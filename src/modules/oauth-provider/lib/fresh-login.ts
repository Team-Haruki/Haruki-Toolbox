import type { OAuthLoginRequest } from "@/modules/oauth-provider/api/challenges"
import { isSilentRequest } from "@/modules/oauth-provider/lib/authorize-request"

// An app can ask for a recent sign-in (`prompt=login`, `max_age`). Hydra takes
// any accept for one, so the backend compares the sign-in time Kratos keeps
// with the request and refuses an accept that comes with an older session. A
// backend that does not check says nothing about it, and any session will do.

/** `updatedData.code` of the 403 answering an accept with a session that is too old. */
export const FRESH_LOGIN_REQUIRED = "fresh_login_required"

/**
 * Whether an accept with this session is sure to be refused, so that the
 * person can be asked to sign in again right away. The backend decides: with
 * anything unknown the accept is worth sending. A silent request is always
 * sent, because the backend then tells the app itself that a sign-in is due.
 */
export function isSessionTooOld(login: OAuthLoginRequest, authenticatedAt: string | undefined): boolean {
  if (!login.fresh_login_required || isSilentRequest(login.request_url)) {
    return false
  }
  // An unreadable time is NaN, which is never earlier.
  return Date.parse(authenticatedAt ?? "") < Date.parse(login.fresh_login_after ?? "")
}
