import { request } from "@/core/http/call-api"
import type { APIResponse } from "@/types/response"

/**
 * Asks the backend to mail a link and a code for account recovery. The answer
 * is the same whether or not an account has the address.
 */
export async function sendRecoveryEmail(email: string, challengeToken?: string): Promise<void> {
  await request<APIResponse<null>>("/api/user/reset-password/send", {
    method: "POST",
    data: challengeToken ? { email, challengeToken } : { email },
  })
}
