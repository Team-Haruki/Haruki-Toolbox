import type { AxiosError } from "axios"
import { toast } from "vue-sonner"
import type { Router } from "vue-router"
import { apiClient, isTransientRequestError } from "@/core/http/call-api"
import { resolveRequestBaseURL } from "@/core/http/url"
import { routeNeedsSession } from "@/core/router/navigation"
import {
    decideSecondFactor,
    forgetKratosSessionState,
    loadKratosSessionState,
    resolveSecondFactorGate,
} from "@/core/session/assurance"
import { endSession } from "@/core/session/end-session"
import { checkLiveSession } from "@/core/session/live-session"
import { useSettingsStore } from "@/shared/stores/settings"
import { useUserStore } from "@/shared/stores/user"
import { translate, whenI18nSettled } from "@/shared/i18n"
import { isAccountBannedMessage, readAccountBanReason } from "@/lib/account-status"
import { isAdminReauthRequiredError } from "@/lib/admin-reauth"
import { isAdminSecondFactorRequiredError } from "@/lib/admin-second-factor"
import { extractErrorMessage, getApiErrorMessage } from "@/lib/error-utils"
import { createRequestId } from "@/lib/request-id"

/** A ban can come with a reason to read, and nothing else on the page repeats it. */
const ACCOUNT_BANNED_TOAST_MS = 15_000

let secondFactorRedirectInProgress = false
let bannedSessionEnd: Promise<void> | null = null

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

/**
 * The gateway answers 401 for a session that ended, for one that still owes
 * its second factor and for a request about another account. Kratos is asked
 * which it is before anything on screen changes.
 */
async function handleUnauthorized(error: AxiosError, router: Router): Promise<void> {
    if (error.config?.skipAuthRedirect || !useUserStore().isLoggedIn) {
        return
    }
    await checkLiveSession(router, "request-refused")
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

async function handleForbidden(error: AxiosError, router: Router): Promise<void> {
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

    // Always say why, whatever the request asked for with skipErrorToast.
    const reason = readAccountBanReason(rawMessage)
    toast.error(translate("core.auth.accountBannedTitle"), {
        id: "account-banned",
        duration: ACCOUNT_BANNED_TOAST_MS,
        description: reason
            ? translate("core.auth.accountBannedWithReason", { reason })
            : translate("core.auth.accountBannedDescription"),
    })
    if (useUserStore().sessionStatus === "signed-out") {
        return
    }
    bannedSessionEnd ??= endBannedSession(router).finally(() => {
        bannedSessionEnd = null
    })
    await bannedSessionEnd
}

async function endBannedSession(router: Router): Promise<void> {
    const ended = endSession("banned")
    // Home, not the sign-in page: that one hands the browser to Kratos at
    // once, and the reason would go with the page.
    if (routeNeedsSession(router.currentRoute.value)) {
        await router.push("/")
    }
    await ended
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
    const status = error.response?.status
    if (status === 401) {
        await handleUnauthorized(error, router)
        return
    }
    if (status === 403) {
        await handleForbidden(error, router)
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
        (response) => response,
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
