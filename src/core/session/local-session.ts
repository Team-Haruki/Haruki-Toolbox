import { forgetKratosSessionState } from "@/core/session/assurance"
import { resolveUserSettingsFromKratosSession, type KratosWhoAmIResponse } from "@/core/session/kratos-client"
import { useUserStore } from "@/shared/stores/user"
import type { UserSettings } from "@/types/get-settings"

let epoch = 0

/**
 * Changes whenever the session of this document ends. An answer that was
 * requested under an older epoch is about a session that is gone and must
 * not be put on screen.
 */
export function currentSessionEpoch(): number {
  return epoch
}

/** Whether the cached account is the one Kratos reports; false when the two have nothing in common to compare. */
function isCachedAccount(live: UserSettings): boolean {
  const cached = useUserStore()
  const pairs: Array<[string | null | undefined, string | null | undefined]> = [
    [cached.userId, live.userId],
    [cached.kratosIdentityId, live.kratosIdentityId],
    [cached.emailInfo?.email.toLowerCase(), live.emailInfo?.email.toLowerCase()],
  ]
  const comparable = pairs.find(([left, right]) => left && right)
  return comparable !== undefined && comparable[0] === comparable[1]
}

/** Signed in, with the complete record of the backend. */
export function applyAccount(account: UserSettings) {
  const userStore = useUserStore()
  userStore.replaceUser(account)
  userStore.setEmailUnlinked(false)
  userStore.setVerificationRequired(false)
  userStore.setSettingsSyncState("synced")
  userStore.setSessionStatus("signed-in")
}

/**
 * Signed in as far as Kratos knows, while the backend has not answered. A
 * Kratos session says little about the account, so what is cached stays until
 * the record arrives (`settingsSyncState` "loading"; App.vue fetches it) -
 * unless it is somebody else's.
 */
export function adoptKratosSession(session: KratosWhoAmIResponse) {
  const userStore = useUserStore()
  const live = resolveUserSettingsFromKratosSession(session)
  if (live && !isCachedAccount(live)) {
    userStore.clearUser()
  }
  if (live) {
    userStore.setUser(live)
  }
  // A refusal of this address that came first is the answer: asking again brings the same one.
  const refused = userStore.isEmailUnlinked || userStore.isVerificationRequired
  userStore.setSettingsSyncState(refused ? "failed" : "loading")
  userStore.setSessionStatus("signed-in")
}

/** Forgets the account of this document. Whether the session itself ended is up to the caller. */
export function clearLocalSession() {
  epoch += 1
  const userStore = useUserStore()
  userStore.clearUser()
  userStore.setEmailUnlinked(false)
  userStore.setVerificationRequired(false)
  forgetKratosSessionState()
}
