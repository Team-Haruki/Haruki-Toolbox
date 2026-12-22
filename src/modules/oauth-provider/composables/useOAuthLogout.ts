import { useRouter } from "vue-router"
import { endSession } from "@/core/session/end-session"
import { acceptOAuthLogout, rejectOAuthLogout } from "@/modules/oauth-provider/api/challenges"
import { useOAuthRequest } from "@/modules/oauth-provider/composables/useOAuthRequest"

/** An app asks to sign the person out (`/logout?logout_challenge=`). Works signed out as well. */
export function useOAuthLogout() {
  const router = useRouter()
  const flow = useOAuthRequest("logout")
  const { answer } = flow

  async function confirm() {
    await answer("confirm", async (challenge) => {
      // This site's own session first. The app's request is anonymous and is
      // only used up once it is accepted, so whichever step fails, the button
      // can be pressed again.
      await endSession("sign-out")
      return await acceptOAuthLogout(challenge)
    })
  }

  async function cancel() {
    await answer("cancel", async (challenge) => {
      await rejectOAuthLogout(challenge).catch(() => undefined)
      await router.push({ name: "home" })
      return null
    })
  }

  return { ...flow, confirm, cancel }
}
