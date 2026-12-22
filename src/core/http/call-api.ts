import axios, { type AxiosError, type AxiosInstance, type AxiosRequestConfig, type AxiosResponse } from "axios"
import { toast } from "vue-sonner"
import { useUserStore } from "@/shared/stores/user"
import { useSettingsStore } from "@/shared/stores/settings"
import { redirectToLogin } from "@/core/router/navigation"
import { extractErrorMessage, getApiErrorMessage } from "@/lib/error-utils"
import { isAccountBannedMessage, readAccountBanReason } from "@/lib/account-status"
import { createRequestId } from "@/lib/request-id"
import type { Router } from "vue-router"
import type { APIResponse } from "@/types/response"
import { translate, whenI18nSettled } from "@/shared/i18n"
import { isAdminReauthRequiredError, withAdminReauthRetry } from "@/lib/admin-reauth"
import { isAdminSecondFactorRequiredError } from "@/lib/admin-second-factor"
import { requestAdminReauth } from "@/core/http/admin-reauth"
import { resolveRequestBaseURL } from "@/core/http/url"

declare module 'axios' {
    export interface AxiosRequestConfig {
        skipErrorToast?: boolean
        skipAuthRedirect?: boolean
        retry?: number
        retryAttempt?: number
        retryMax?: number
        /** Do not open the admin re-authentication prompt for this request. */
        skipAdminReauth?: boolean
    }
}

export const apiClient: AxiosInstance = axios.create({
    timeout: 60000,
    withCredentials: true,
    headers: {
        "Content-Type": "application/json",
    },
})

let authRedirectInProgress = false
let sessionExpiredHandled = false
let kratosSessionCheckInProgress: Promise<boolean | null> | null = null
let secondFactorRedirectInProgress = false

function isCrossOriginBrowserRequest(baseURL: string | undefined): boolean {
    if (typeof window === "undefined" || !baseURL) {
        return false
    }

    try {
        return new URL(baseURL, window.location.href).origin !== window.location.origin
    } catch {
        return false
    }
}

function isIdempotentMethod(method?: string): boolean {
    const normalizedMethod = (method ?? "GET").toUpperCase()
    return normalizedMethod === "GET" || normalizedMethod === "HEAD" || normalizedMethod === "OPTIONS"
}

function shouldRetry(error: unknown): error is AxiosError {
    if (!axios.isAxiosError(error)) {
        return false
    }

    const status = error.response?.status
    if (typeof status === "number" && status >= 500) {
        return true
    }

    return error.code === "ECONNABORTED" || error.code === "ERR_NETWORK"
}

async function retryDelay(attempt: number) {
    const delayMs = 150 * 2 ** Math.max(attempt - 1, 0)
    await new Promise((resolve) => setTimeout(resolve, delayMs))
}

async function hasActiveKratosSession(): Promise<boolean | null> {
    if (!kratosSessionCheckInProgress) {
        kratosSessionCheckInProgress = import("@/modules/auth/lib/kratos")
            .then(({ fetchKratosWhoAmI }) => fetchKratosWhoAmI())
            .then((session) => session !== null)
            .catch(() => null)
            .finally(() => {
                kratosSessionCheckInProgress = null
            })
    }

    return await kratosSessionCheckInProgress
}

type UserStore = ReturnType<typeof useUserStore>

function resetAuthTracking(response: AxiosResponse): void {
    const userStore = useUserStore()
    if (response.config?.skipAuthRedirect !== true || userStore.isLoggedIn) {
        authRedirectInProgress = false
        sessionExpiredHandled = false
    }
}

function shouldHandleSessionExpiration(error: AxiosError): boolean {
    return !error.config?.skipAuthRedirect && !authRedirectInProgress && !sessionExpiredHandled
}

async function handleUnauthorized(error: AxiosError, userStore: UserStore, router: Router): Promise<void> {
    if (!userStore.isLoggedIn) {
        authRedirectInProgress = false
        return
    }
    if (!shouldHandleSessionExpiration(error)) {
        return
    }

    const kratosSessionActive = await hasActiveKratosSession()
    if (kratosSessionActive !== false) {
        if (kratosSessionActive) {
            userStore.setSessionActive(true)
        }
        return
    }

    authRedirectInProgress = true
    sessionExpiredHandled = true
    toast.error(translate("core.auth.sessionExpiredTitle"), {
        description: translate("core.auth.sessionExpiredDescription"),
    })
    userStore.clearUser()
    await redirectToLogin(router, {
        redirect: router.currentRoute.value.fullPath,
        reason: "session-expired",
    })
}

/**
 * An admin route refused the session for lack of a second factor. The route
 * guard normally sends the admin to it before the page opens; this covers a
 * page that opened anyway (Kratos did not answer the guard). The admin is
 * taken to the verification or the setup, which say why they opened; the
 * refused request is not sent again, they repeat the action on their return.
 * When Kratos sees nothing to verify or set up, a toast is all there is.
 */
async function handleAdminSecondFactorRequired(router: Router): Promise<void> {
    if (secondFactorRedirectInProgress) {
        return
    }

    secondFactorRedirectInProgress = true
    // The page whose request was refused: the one to return to, and the one
    // the person must still be on for any of this to concern them.
    const refusedOn = router.currentRoute.value.fullPath
    try {
        const {
            decideSecondFactor,
            forgetKratosSessionState,
            loadKratosSessionState,
            resolveSecondFactorGate,
        } = await import("@/modules/auth/lib/session-assurance")
        // What the guard was told no longer holds.
        forgetKratosSessionState()
        const decision = decideSecondFactor({
            gate: resolveSecondFactorGate(await loadKratosSessionState()),
            returned: false,
            target: refusedOn,
        })
        // They went elsewhere while Kratos was asked: leave them there.
        if (router.currentRoute.value.fullPath !== refusedOn) {
            return
        }
        if (decision.kind === "redirect") {
            await router.push(decision.location)
            return
        }
        // One toast however many requests of the page were refused.
        toast.error(translate("core.auth.secondFactorRequiredTitle"), {
            id: "admin-second-factor-required",
            description: translate("core.auth.secondFactorRequiredDescription"),
        })
    } finally {
        secondFactorRedirectInProgress = false
    }
}

async function handleForbidden(error: AxiosError, userStore: UserStore, router: Router): Promise<void> {
    // `request()` turns this one into the re-authentication prompt; the caller
    // reports it if the admin cancels.
    if (!error.config?.skipAdminReauth && isAdminReauthRequiredError(error)) {
        return
    }
    if (isAdminSecondFactorRequiredError(error)) {
        await handleAdminSecondFactorRequired(router)
        return
    }
    // Only the backend's own-account ban message ("Your account has been
    // banned…") ends the session; 403s about other users ("grantee user is
    // banned", "this account is bound by a banned user") are ordinary denials.
    const rawMessage = getApiErrorMessage(error.response?.data)
    if (!isAccountBannedMessage(rawMessage)) {
        if (!error.config?.skipErrorToast) {
            toast.error(translate("core.auth.permissionDeniedTitle"), {
                description: extractErrorMessage(error, translate("core.auth.permissionDeniedDescription")),
            })
        }
        return
    }

    // Always surface banned reason before forcing logout redirect.
    // This should not be suppressed by local skipErrorToast defaults.
    const reason = readAccountBanReason(rawMessage)
    toast.error(translate("core.auth.accountBannedTitle"), {
        description: reason
            ? translate("core.auth.accountBannedWithReason", { reason })
            : translate("core.auth.accountBannedDescription"),
    })
    if (userStore.isLoggedIn) {
        userStore.clearUser()
        await redirectToLogin(router)
    }
}

function handleOtherResponseError(error: AxiosError): void {
    if (!error.response || error.config?.skipErrorToast) {
        return
    }

    toast.error(translate("core.auth.apiRequestFailedTitle"), {
        description: extractErrorMessage(error, translate("core.auth.apiRequestFailedDescription")),
    })
}

async function handleResponseError(error: AxiosError, router: Router): Promise<void> {
    // The session bootstrap runs beside the locale download: a refusal that
    // arrives first must not be reported with raw translation keys.
    await whenI18nSettled()
    const userStore = useUserStore()
    const status = error.response?.status
    if (status === 401) {
        await handleUnauthorized(error, userStore, router)
        return
    }
    if (status === 403) {
        await handleForbidden(error, userStore, router)
        return
    }
    handleOtherResponseError(error)
}

export function setupInterceptors(router: Router) {
    apiClient.interceptors.request.use((config) => {
        const settingsStore = useSettingsStore()
        config.baseURL = resolveRequestBaseURL(config.baseURL, settingsStore.currentEndpoint)
        if (!isCrossOriginBrowserRequest(config.baseURL) && !config.headers.get("X-Request-ID")) {
            config.headers.set("X-Request-ID", createRequestId())
        }
        return config
    })
    apiClient.interceptors.response.use(
        (response) => {
            resetAuthTracking(response)
            return response
        },
        async (error: AxiosError) => {
            const retryAttempt = Number(error.config?.retryAttempt ?? 0)
            const retryMax = Number(error.config?.retryMax ?? 0)
            const willRetry = shouldRetry(error) && retryAttempt < retryMax
            if (willRetry) {
                throw error
            }

            await handleResponseError(error, router)
            throw error
        }
    )
}

export async function request<T = unknown>(
    url: string,
    options: AxiosRequestConfig = {}
): Promise<T> {
    const response = await requestWithResponse<T>(url, options)
    return response.data
}

export async function requestWithResponse<T = unknown>(
    url: string,
    options: AxiosRequestConfig = {}
): Promise<AxiosResponse<T>> {
    const { retry, ...axiosOptions } = options
    const requestOptions: AxiosRequestConfig = {
        ...axiosOptions,
        // Most feature modules provide local error toasts. Default to local handling
        // to avoid duplicate toasts from both interceptor and page-level catches.
        skipErrorToast: axiosOptions.skipErrorToast ?? true,
    }
    const method = (requestOptions.method ?? "GET").toUpperCase()
    const maxRetries = retry ?? (isIdempotentMethod(method) ? 1 : 0)
    const send = () => sendWithTransientRetry<T>(url, requestOptions, maxRetries)
    if (requestOptions.skipAdminReauth) {
        return await send()
    }
    // Admin routes behind a recent-reauth check: ask for the password, then
    // resend once. The guarded handler never ran, so resending a PUT/POST is safe.
    return await withAdminReauthRetry(send, requestAdminReauth)
}

async function sendWithTransientRetry<T>(
    url: string,
    requestOptions: AxiosRequestConfig,
    maxRetries: number
): Promise<AxiosResponse<T>> {
    let attempt = 0

    while (true) {
        try {
            const response = await apiClient.request<T>({
                url,
                retryAttempt: attempt,
                retryMax: maxRetries,
                ...requestOptions,
            })
            return response
        } catch (error) {
            if (!shouldRetry(error) || attempt >= maxRetries) {
                throw error
            }

            attempt += 1
            await retryDelay(attempt)
        }
    }
}

/**
 * `response.updatedData`, or a translated "incomplete response" error naming
 * `context`. Pass the context as a thunk when its string lives in a lazily
 * loaded bundle: it is then only resolved on failure, so a background call
 * made before that bundle loads neither warns nor renders a raw key.
 */
export function unwrapUpdatedData<T>(
    response: APIResponse<T>,
    context: string | (() => string) = () => translate("common.apiResponse")
): T {
    if (response.updatedData == null) {
        throw new Error(translate("common.missingUpdatedData", { context: typeof context === "function" ? context() : context }))
    }
    return response.updatedData
}

export function readUpdatedItems<T>(
    updatedData: { items?: T[] } | T[] | null | undefined
): T[] {
    if (Array.isArray(updatedData)) {
        return updatedData
    }

    const items = updatedData?.items
    return Array.isArray(items) ? items : []
}

export function readUpdatedTotal(
    updatedData: { total?: number } | null | undefined
): number {
    return typeof updatedData?.total === "number" ? updatedData.total : 0
}
