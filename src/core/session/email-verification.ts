import { watch } from "vue"
import type { RouteLocationNormalized, RouteLocationRaw, Router } from "vue-router"
import { loadKratosSessionState } from "@/core/session/assurance"
import { resolveUserSettingsFromKratosSession, type KratosWhoAmIResponse } from "@/core/session/kratos-client"
import { routeNeedsSession } from "@/core/session/login-redirect"
import { useUserStore } from "@/shared/stores/user"

/**
 * Somebody who signed in for the first time has no account yet: the backend
 * sets it up once the e-mail address is confirmed, and answers 401 until then.
 * Kratos knows the session, and that the address is not confirmed.
 *
 * An account whose owner changed the address is another matter: the backend
 * knows it, and it stays usable.
 */
export function isAddressUnverified(session: KratosWhoAmIResponse): boolean {
  const email = resolveUserSettingsFromKratosSession(session)?.emailInfo
  return email !== undefined && !email.verified
}

/** Whether a 401 of the backend means that the address has to be confirmed first. */
export async function owesEmailVerification(): Promise<boolean> {
  const state = await loadKratosSessionState()
  return state?.status === "active" && isAddressUnverified(state.session)
}

/** What works without an account: confirming or changing the address, and the way out. */
function isOpenWithoutAccount(route: RouteLocationNormalized): boolean {
  const name = String(route.name ?? "")
  return name === "user.verification"
    || name === "user.recovery"
    || name === "user.error"
    || name === "oauth.logout"
    || name.startsWith("user.identity")
    // Kratos opens its settings, the address among them, on this page.
    || (name === "user.settings" && route.query.flow !== undefined)
}

function verificationOf(route: RouteLocationNormalized): RouteLocationRaw {
  return { name: "user.verification", query: { return_to: route.fullPath } }
}

/** Where a page leads that needs the account which does not exist yet. */
export function resolveVerificationRedirect(to: RouteLocationNormalized): RouteLocationRaw | undefined {
  const needsAccount = routeNeedsSession(to) || to.meta.waitsForSession === true
  return useUserStore().isVerificationRequired && needsAccount && !isOpenWithoutAccount(to)
    ? verificationOf(to)
    : undefined
}

/**
 * Takes the person to the verification once, from whatever page they came in
 * on, and that page is where they return to. Public pages can be read
 * afterwards; the guard sends the others back here.
 */
export function followEmailVerification(router: Router) {
  let offered = false
  const offer = async () => {
    const route = router.currentRoute.value
    if (offered || route.matched.length === 0 || !useUserStore().isVerificationRequired) {
      return
    }
    if (route.name === "user.verification") {
      offered = true
    } else if (!isOpenWithoutAccount(route)) {
      // Another navigation may win; the hook below tries again after it.
      await router.replace(verificationOf(route))
    }
  }
  watch(() => useUserStore().isVerificationRequired, offer)
  router.afterEach((_to, _from, failure) => {
    if (!failure) void offer()
  })
}
