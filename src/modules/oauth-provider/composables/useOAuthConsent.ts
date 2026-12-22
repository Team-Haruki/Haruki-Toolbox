import { computed, watch } from "vue"
import { useRoute, useRouter } from "vue-router"
import { useI18n } from "vue-i18n"
import { endSession } from "@/core/session/end-session"
import { useUserStore } from "@/shared/stores/user"
import { acceptOAuthConsent, denyOAuthRequest, type OAuthConsentRequest } from "@/modules/oauth-provider/api/challenges"
import { useOAuthRequest } from "@/modules/oauth-provider/composables/useOAuthRequest"
import {
  buildSwitchAccountAuthorizeUrl,
  isConsentSubjectMismatch,
} from "@/modules/oauth-provider/lib/authorize-request"

/** An app asks for permissions (`/oauth2/consent?consent_challenge=`): allow, deny or switch account. */
export function useOAuthConsent() {
  const route = useRoute()
  const router = useRouter()
  const userStore = useUserStore()
  const { t } = useI18n()
  const flow = useOAuthRequest("consent")
  const { request, loadErrorStatus, answer } = flow

  // The request is bound to the person that passed the login challenge;
  // accepting it never re-binds it. After a sign-out and sign-in as someone
  // else it must not be authorized "as" the new person.
  const subjectMismatch = computed(() =>
    loadErrorStatus.value === 403
    || isConsentSubjectMismatch(request.value?.subject, {
      userId: userStore.userId,
      kratosIdentityId: userStore.kratosIdentityId,
    })
  )

  /** A request "switch account" already declined, and where that sends the browser. */
  let declined: { request: OAuthConsentRequest; redirectUrl: string } | null = null

  async function allow() {
    const consent = request.value
    if (!consent || subjectMismatch.value) {
      return
    }
    await answer("allow", (challenge) => acceptOAuthConsent(challenge, {
      grantScope: consent.requested_scope ?? [],
      grantAccessTokenAudience: consent.requested_access_token_audience ?? [],
    }))
  }

  async function deny() {
    await answer("deny", (challenge) => denyOAuthRequest("consent", challenge, t("oauth.consent.rejectDescription")))
  }

  /**
   * Signs out in place and starts the authorization over for the next account.
   *
   * With the app's own authorize request at hand, that request is repeated
   * with `prompt=login`, so Hydra asks for whoever signs in next. Without it
   * this one is declined first, which only the session it belongs to may do;
   * the app sees `access_denied` and can start again. A request that already
   * belongs to somebody else can only be answered by them, so signing in comes
   * back to it.
   */
  async function switchAccount() {
    await answer("switch", async (challenge) => {
      const consent = request.value
      const authorizeUrl = buildSwitchAccountAuthorizeUrl(consent?.request_url)
      if (!authorizeUrl && consent && !subjectMismatch.value && declined?.request !== consent) {
        const redirectUrl = await denyOAuthRequest("consent", challenge, t("oauth.consent.switchAccountRejectDescription"))
        declined = { request: consent, redirectUrl }
      }
      const returnHere = subjectMismatch.value
      const next = authorizeUrl ?? (consent && declined?.request === consent ? declined.redirectUrl : "")
      await endSession("sign-out")
      if (next) {
        return next
      }
      await router.push({ name: "user.login", query: returnHere ? { redirect: route.fullPath } : {} })
      return null
    })
  }

  // Hydra needs no decision for this one (the app is trusted, or was allowed before).
  let passedOn: OAuthConsentRequest | null = null
  watch([request, subjectMismatch] as const, ([consent, mismatch]) => {
    if (consent?.skip && !mismatch && consent !== passedOn) {
      passedOn = consent
      void allow()
    }
  })

  return { ...flow, subjectMismatch, allow, deny, switchAccount }
}
