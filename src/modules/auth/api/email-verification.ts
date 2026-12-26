import { request, unwrapUpdatedData } from "@/core/http/call-api"
import { translate } from "@/shared/i18n"
import type { APIResponse } from "@/types/response"
import type { EmailInfo } from "@/types/store"

const BASE = "/api/user/me/email-verification"

// The address comes from the session, never from the page. The page reports
// errors itself and looks at the session after a 401.
async function post(action: "send" | "verify", data: object): Promise<EmailInfo> {
  const response = await request<APIResponse<{ emailInfo: EmailInfo }>>(`${BASE}/${action}`, {
    method: "POST",
    data,
    skipErrorToast: true,
    skipAuthRedirect: true,
  })
  return unwrapUpdatedData(response, translate("auth.verification.unavailable")).emailInfo
}

/** Mails a code to the account's address; `verified` when there is nothing left to confirm. */
export function sendVerificationCode(challengeToken?: string): Promise<EmailInfo> {
  return post("send", challengeToken ? { challengeToken } : {})
}

export function submitVerificationCode(code: string): Promise<EmailInfo> {
  return post("verify", { code })
}
