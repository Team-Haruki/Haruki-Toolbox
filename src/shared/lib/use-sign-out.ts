import { ref } from "vue"
import { toast } from "vue-sonner"
import { signOutAndLeave } from "@/core/session/end-session"
import { extractErrorMessage } from "@/lib/error-utils"
import { translate } from "@/shared/i18n"

/** What a "sign out" button needs: one sign-out at a time, and a failed one offers to try again. */
export function useSignOut() {
  const signingOut = ref(false)

  async function signOut() {
    if (signingOut.value) return
    signingOut.value = true
    try {
      await signOutAndLeave()
    } catch (error: unknown) {
      signingOut.value = false
      toast.error(translate("core.auth.signOutFailedTitle"), {
        id: "sign-out-failed",
        description: extractErrorMessage(error),
        action: { label: translate("core.loadError.retry"), onClick: () => void signOut() },
      })
    }
  }

  return { signingOut, signOut }
}
