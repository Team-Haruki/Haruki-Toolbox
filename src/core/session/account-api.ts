import { request } from "@/core/http/call-api"
import type { APIResponse, UserSettings } from "@/types"
import type { AxiosRequestConfig } from "axios"

/** The complete record of the signed-in account, whoever the session belongs to. */
export async function getCurrentUser(
  options?: AxiosRequestConfig
): Promise<APIResponse<UserSettings>> {
  return await request<APIResponse<UserSettings>>("/api/user/me", {
    method: "GET",
    ...options,
  })
}
