import { describeError, getApiErrorMessage, readApiErrorStatus } from "@/lib/error-utils"
import { readRetryAfter } from "@/lib/retry-after"
import { translate } from "@/shared/i18n"
import { isAxiosError } from "axios"

export const VERIFICATION_CODE_LENGTH = 8

/** The code as the backend takes it, or null for a text that cannot be one: that is not worth an attempt. */
export function normalizeVerificationCode(value: string): string | null {
  const code = value.replace(/\s/g, "")
  return code.length === VERIFICATION_CODE_LENGTH && /^\d+$/.test(code) ? code : null
}

export interface VerificationProblem {
  /**
   * - `session`: the session ended or owes its second factor.
   * - `address`: the account has another address now.
   * - `code`: the code itself; said at its field.
   * - `wait`: too many mails, or too many codes; `seconds` until the next one, 0 when unknown.
   */
  kind: "session" | "address" | "code" | "wait" | "other"
  message: string
  seconds: number
}

/** What a refused mail or code means for the page. */
export function readVerificationProblem(error: unknown, action: "send" | "verify"): VerificationProblem {
  const status = readApiErrorStatus(error)
  const raw = isAxiosError(error) ? getApiErrorMessage(error.response?.data)?.trim().toLowerCase() : undefined
  const problem = (kind: VerificationProblem["kind"], message: string, seconds = 0) => ({ kind, message, seconds })

  if (status === 401) {
    return problem("session", translate("auth.verification.unavailable"))
  }
  if (status === 429) {
    // Another mail does not help who tried too many codes, and the mails that arrived still count.
    return problem("wait", translate(`auth.verification.${action === "send" ? "tooManyMails" : "tooManyCodes"}`), readRetryAfter(error) ?? 0)
  }
  if (status === 409) {
    return problem("address", translate("auth.verification.addressChanged"))
  }
  if (raw === "verification code expired or not found") {
    return problem("code", translate("backendMessages.codeInvalidOrExpired"))
  }
  const { message } = describeError(error, translate("auth.verification.unavailable"))
  return problem(raw === "invalid verification code" ? "code" : "other", message)
}
