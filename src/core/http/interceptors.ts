import type { AxiosError, AxiosResponse } from "axios"
import { toast } from "vue-sonner"
import type { Router } from "vue-router"
import { apiClient, isTransientRequestError } from "@/core/http/call-api"
import { resolveRequestBaseURL } from "@/core/http/url"
import { redirectToLogin } from "@/core/router/navigation"
import {
    decideSecondFactor,
    forgetKratosSessionState,
    loadKratosSessionState,
    resolveSecondFactorGate,
} from "@/core/session/assurance"
import { fetchKratosSessionState } from "@/core/session/kratos-client"
import { useSettingsStore } from "@/shared/stores/settings"
import { useUserStore } from "@/shared/stores/user"
import { translate, whenI18nSettled } from "@/shared/i18n"
import { isAccountBannedMessage, readAccountBanReason } from "@/lib/account-status"
import { isAdminReauthRequiredError } from "@/lib/admin-reauth"
import { isAdminSecondFactorRequiredError } from "@/lib/admin-second-factor"
import { extractErrorMessage, getApiErrorMessage } from "@/lib/error-utils"
import { createRequestId } from "@/lib/request-id"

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

async function hasActiveKratosSession(): Promise<boolean | null> {
    if (!kratosSessionCheckInProgress) {
        kratosSessionCheckInProgress = fetchKratosSessionState()
            .then((state) => state.status === "second-factor-required" ? null : state.status === "active")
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
            const willRetry = isTransientRequestError(error) && retryAttempt < retryMax
            if (willRetry) {
                throw error
            }

            await handleResponseError(error, router)
            throw error
        }
    )
}
