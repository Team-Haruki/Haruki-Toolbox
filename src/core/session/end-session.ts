import { TranslatedError } from "@/lib/translated-error"
import { clearAccountData } from "@/core/session/account-data"
import { forgetKratosSessionState } from "@/core/session/assurance"
import { performKratosLogout } from "@/core/session/kratos-client"
import { clearLocalSession } from "@/core/session/local-session"
import { announceSession } from "@/core/session/session-channel"
import { translate } from "@/shared/i18n"

/**
 * - `sign-out`: the person asked for it.
 * - `expired`: Kratos confirmed that there is no session any more.
 * - `banned`: the backend refused the account; it ends the Kratos session itself, best effort.
 * - `unconfirmed`: a request was refused as signed out, and Kratos was not
 *   asked. The session may well be alive, so the cached data stays.
 */
export type SessionEndCause = "sign-out" | "expired" | "banned" | "unconfirmed"

let lastCause: SessionEndCause | null = null

/** Why the last session of this document ended; null while none has. */
export function lastSessionEndCause(): SessionEndCause | null {
  return lastCause
}

/**
 * The one way a session ends in this document.
 *
 * A sign-out asks Kratos first: when it fails there, this rejects and nothing
 * was changed, because the browser is still signed in and saying otherwise
 * would leave the account open to whoever uses it next. The message is for
 * the person: callers show it and offer to try again. A ban is a fact already,
 * so it holds here at once, however long Kratos takes.
 */
export async function endSession(cause: SessionEndCause): Promise<void> {
  if (cause === "sign-out") {
    await performKratosLogout().catch((error: unknown) => {
      throw new TranslatedError(translate("core.auth.signOutFailedDescription"), { cause: error })
    })
  }

  // Before the store changes: a page that waits for the session reads it then.
  lastCause = cause
  clearLocalSession()
  if (cause === "unconfirmed") {
    return
  }
  announceSession(null)
  await Promise.all([
    clearAccountData(),
    cause === "banned" ? performKratosLogout().then(forgetKratosSessionState, () => undefined) : undefined,
  ])
}

/** What a "sign out" button does: ends the session, then starts over on the sign-in page. */
export async function signOutAndLeave(): Promise<void> {
  await endSession("sign-out")
  // A new document: nothing the account had on screen or in memory outlives it.
  window.location.assign("/user/login")
}
