import { toast } from "vue-sonner"
import type { RouteLocationNormalized, RouteLocationRaw, Router } from "vue-router"
import { useUserStore } from "@/shared/stores/user"
import { ensureI18nBundles, translate } from "@/shared/i18n"
import { resolveI18nBundlesForPath } from "@/shared/i18n/bundles"
import { routeNeedsSession } from "@/core/session/login-redirect"
import { waitForAccount, waitForSession } from "@/core/session/bootstrap"
import { resolveVerificationRedirect } from "@/core/session/email-verification"
import { lastSessionEndCause } from "@/core/session/end-session"
import { currentSessionEpoch } from "@/core/session/local-session"
import { resolveSafeRedirectTarget } from "@/core/session/safe-redirect"
import { clearLoginReason, isLoginReason, rememberLoginReason } from "@/core/session/login-reason"
import {
    SECOND_FACTOR_RETURN_PARAM,
    decideSecondFactor,
    isSecondFactorAalQuery,
    loadSecondFactorGate,
    withoutSecondFactorReturnMarker,
} from "@/core/session/assurance"

const SESSION_UNCONFIRMED_TOAST_ID = "session-unconfirmed"
/** Long enough to use its "try again": the address of the page is gone from the first navigation. */
const SESSION_UNCONFIRMED_TOAST_MS = 30_000

/**
 * The admin area needs a session that passed a second factor (the backend
 * refuses every admin request without one). Returns where to go instead, or
 * nothing when the page may open. See `core/session/assurance.ts`.
 */
async function resolveAdminSecondFactorRedirect(
    router: Router,
    to: RouteLocationNormalized
): Promise<RouteLocationRaw | undefined> {
    const returned = to.query[SECOND_FACTOR_RETURN_PARAM] === "1"
    const query = withoutSecondFactorReturnMarker(to.query)
    const decision = decideSecondFactor({
        gate: await loadSecondFactorGate(),
        returned,
        target: router.resolve({ path: to.path, query, hash: to.hash }).fullPath,
    })

    switch (decision.kind) {
        case "continue":
            return undefined
        case "strip-marker":
            return { path: to.path, query, hash: to.hash, replace: true }
        case "failed":
            toast.error(translate("core.auth.secondFactorIncompleteTitle"), {
                description: translate("core.auth.secondFactorIncompleteDescription"),
            })
            return "/"
        case "redirect":
            return decision.location
    }
}

/** Refuses the page and stays where the person is; the first navigation of a document has nowhere to stay. */
function stay(from: RouteLocationNormalized): RouteLocationRaw | false {
    return from.matched.length > 0 ? false : "/"
}

/**
 * Neither the backend nor Kratos said who is signed in. That is no reason to
 * send a signed-in person to the sign-in page, and none to open the page.
 */
function holdBackUnconfirmed(router: Router, to: RouteLocationNormalized, from: RouteLocationNormalized): RouteLocationRaw | false {
    toast.error(translate("core.auth.sessionUnconfirmedTitle"), {
        id: SESSION_UNCONFIRMED_TOAST_ID,
        duration: SESSION_UNCONFIRMED_TOAST_MS,
        description: translate("core.auth.sessionUnconfirmedDescription"),
        action: {
            label: translate("core.loadError.retry"),
            onClick: () => void router.push(to.fullPath),
        },
    })
    return stay(from)
}

function lacksRole(to: RouteLocationNormalized): boolean {
    const userStore = useUserStore()
    return (to.meta.requiresSuperAdmin === true && !userStore.isSuperAdmin)
        || (to.meta.requiresAdmin === true && !userStore.isAdmin)
}

export function setupRouteGuards(router: Router) {
    router.beforeEach(async (to, from) => {
        const userStore = useUserStore()

        const hasKratosFlow = typeof to.query.flow === "string" && to.query.flow.trim() !== ""
        // A signed-in session stays on the sign-in page for its second factor:
        // while the flow is open, and when the page is asked to start one.
        const allowGuestRouteForStepUp = to.name === "user.login"
            && (hasKratosFlow || isSecondFactorAalQuery(to.query.aal))
        const onlyForGuests = to.meta.guestOnly === true && !allowGuestRouteForStepUp
        const needsSession = routeNeedsSession(to)

        if (to.name === "user.login") {
            // A reason arriving in the query (redirectToLogin, the guard below)
            // is kept for the document that comes back from Kratos.
            if (isLoginReason(to.query.reason)) {
                rememberLoginReason(to.query.reason)
            }
        } else {
            clearLoginReason()
        }

        const sessionEpoch = currentSessionEpoch()
        // Every other page opens at once and follows the store.
        if (needsSession || onlyForGuests || to.meta.waitsForSession) {
            await waitForSession()
        }

        if (onlyForGuests && userStore.isLoggedIn) {
            return resolveSafeRedirectTarget(to.query.redirect) ?? "/"
        }

        if (needsSession && !userStore.isLoggedIn) {
            if (userStore.sessionStatus !== "signed-out") {
                return holdBackUnconfirmed(router, to, from)
            }
            // The answer this page waited for was a ban, and its reason is on
            // screen: the sign-in page would leave for Kratos and take it away.
            // The first page may start only after that answer.
            const endedMeanwhile = from.matched.length === 0 || sessionEpoch !== currentSessionEpoch()
            if (endedMeanwhile && lastSessionEndCause() === "banned") {
                return stay(from)
            }
            const requiresRole = to.matched.some((record) => record.meta.requiresAdmin || record.meta.requiresSuperAdmin)
            const reason = requiresRole ? "admin-required" : "auth-required"
            // The login page hands the browser to Kratos right away, so a
            // toast here is lost; the page renders the reason inline instead.
            rememberLoginReason(reason)
            return {
                path: "/user/login",
                query: { redirect: to.fullPath, reason },
            }
        }

        const verification = resolveVerificationRedirect(to)
        if (verification) {
            return verification
        }

        // The role comes with the account's record. Kratos seldom knows it, so
        // without the record a missing role says nothing. A role that is known
        // is used as it is, since the backend checks every admin request.
        const roleUnknown = () => lacksRole(to) && userStore.settingsSyncState !== "synced"
        if (roleUnknown()) {
            await waitForAccount()
            if (roleUnknown()) {
                return holdBackUnconfirmed(router, to, from)
            }
        }
        if (needsSession) {
            toast.dismiss(SESSION_UNCONFIRMED_TOAST_ID)
        }

        if (to.meta.requiresSuperAdmin && !userStore.isSuperAdmin) {
            toast.error(translate("core.auth.permissionDeniedTitle"), {
                description: translate("core.auth.requireSuperAdminDescription"),
            })
            // An admin who opens a super-admin page stays in the admin area;
            // only a normal user is sent back to the home page.
            return userStore.isAdmin ? "/admin/dashboard" : "/"
        }

        if (to.meta.requiresAdmin && !userStore.isAdmin) {
            toast.error(translate("core.auth.permissionDeniedTitle"), {
                description: translate("core.auth.requireAdminDescription"),
            })
            return "/"
        }

        // After the role: a normal user is turned away as before and is never
        // asked for a second factor on the way.
        if (to.matched.some((record) => record.meta.requiresAdmin || record.meta.requiresSuperAdmin)) {
            return await resolveAdminSecondFactorRedirect(router, to)
        }

        // The return marker of a second-factor sign-in means nothing to a page
        // that does not need one: it only leaves the address.
        if (SECOND_FACTOR_RETURN_PARAM in to.query) {
            return { path: to.path, query: withoutSecondFactorReturnMarker(to.query), hash: to.hash, replace: true }
        }
    })

    // Message bundles resolve before the page renders so no raw i18n keys
    // ever flash; bundle loads are memoized, so repeat navigations are free.
    router.beforeResolve(async (to) => {
        const bundles = resolveI18nBundlesForPath(to.path)
        if (bundles.length > 0) {
            await ensureI18nBundles(bundles)
        }
    })
}
