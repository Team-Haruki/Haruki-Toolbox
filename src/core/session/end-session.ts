import { TranslatedError } from "@/lib/translated-error"
import { clearAccountData } from "@/core/session/account-data"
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

/**
 * The one way a session ends in this document.
 *
 * Kratos comes first: when a sign-out fails there, this rejects and nothing
 * was changed, because the browser is still signed in and saying otherwise
 * would leave the account open to whoever uses it next. The message is for
 * the person: callers show it and offer to try again.
 */
export async function endSession(cause: SessionEndCause): Promise<void> {
  if (cause === "sign-out") {
    await performKratosLogout().catch((error: unknown) => {
      throw new TranslatedError(translate("core.auth.signOutFailedDescription"), { cause: error })
    })
  } else if (cause === "banned") {
    await performKratosLogout().catch(() => undefined)
  }

  clearLocalSession()
  if (cause === "unconfirmed") {
    return
  }
  announceSession(null)
  await clearAccountData()
}

/** What a "sign out" button does: ends the session, then starts over on the sign-in page. */
export async function signOutAndLeave(): Promise<void> {
  await endSession("sign-out")
  // A new document: nothing the account had on screen or in memory outlives it.
  window.location.assign("/user/login")
}
