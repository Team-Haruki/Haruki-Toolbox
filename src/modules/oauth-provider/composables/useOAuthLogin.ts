import { computed, ref, watch } from "vue"
import { useRoute } from "vue-router"
import { useI18n } from "vue-i18n"
import { fetchKratosSessionState } from "@/core/session/kratos-client"
import { readApiErrorCode } from "@/lib/error-utils"
import { useUserStore } from "@/shared/stores/user"
import { redirectToKratosBrowserFlow } from "@/modules/auth/lib/kratos"
import { acceptOAuthLogin, denyOAuthRequest, type OAuthLoginRequest } from "@/modules/oauth-provider/api/challenges"
import { useOAuthRequest } from "@/modules/oauth-provider/composables/useOAuthRequest"
import { FRESH_LOGIN_REQUIRED, isSessionTooOld } from "@/modules/oauth-provider/lib/fresh-login"

/**
 * An app asks who is signed in (`/oauth2/login?login_challenge=`). A signed-in
 * person is passed on without a click, unless the app wants a newer sign-in
 * than this session: then they are asked to sign in again, which Kratos does
 * in place (`refresh=true`) and which comes back to this same request.
 */
export function useOAuthLogin() {
  const route = useRoute()
  const userStore = useUserStore()
  const { t } = useI18n()
  const flow = useOAuthRequest("login")
  const { request, answer, isLeaving } = flow

  const needsFreshLogin = ref(false)
  /** The request the page passed on by itself: once each, so a refusal cannot go round. */
  let passedOn: OAuthLoginRequest | null = null

  async function sessionIsTooOld(login: OAuthLoginRequest): Promise<boolean> {
    if (!login.fresh_login_required) {
      return false
    }
    const state = await fetchKratosSessionState().catch(() => null)
    return state?.status === "active" && isSessionTooOld(login, state.session.authenticated_at)
  }

  async function continueLogin() {
    const login = request.value
    if (!login) {
      return
    }
    await answer("continue", async (challenge) => {
      if (await sessionIsTooOld(login)) {
        needsFreshLogin.value = true
        return null
      }
      try {
        return await acceptOAuthLogin(challenge)
      } catch (error: unknown) {
        if (readApiErrorCode(error) !== FRESH_LOGIN_REQUIRED) {
          throw error
        }
        needsFreshLogin.value = true
        return null
      }
    })
  }

  async function cancelLogin() {
    await answer("cancel", (challenge) => denyOAuthRequest("login", challenge, t("oauth.login.rejectDescription")))
  }

  /** Never by itself: a sign-in that does not help must not send the browser round again. */
  function signInAgain() {
    isLeaving.value = true
    redirectToKratosBrowserFlow("login", {
      refresh: true,
      returnTo: new URL(route.fullPath, window.location.origin).toString(),
    })
  }

  watch(
    [request, () => userStore.isLoggedIn] as const,
    ([login, isLoggedIn]) => {
      if (login !== passedOn) {
        needsFreshLogin.value = false
      }
      if (login && isLoggedIn && login !== passedOn) {
        passedOn = login
        void continueLogin()
      }
    }
  )

  return {
    ...flow,
    isLoggedIn: computed(() => userStore.isLoggedIn),
    needsFreshLogin,
    continueLogin,
    cancelLogin,
    signInAgain,
  }
}
