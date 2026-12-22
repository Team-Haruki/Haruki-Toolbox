import { request } from "@/core/http/call-api"
import { buildUserApiPath } from "@/core/http/path"
import type { APIResponse, UserSettings } from "@/types"
import type { AxiosRequestConfig } from "axios"

/** The signed-in account, whoever the session belongs to. */
export async function getCurrentUser(
  options?: AxiosRequestConfig
): Promise<APIResponse<UserSettings>> {
  return await request<APIResponse<UserSettings>>("/api/user/me", {
    method: "GET",
    ...options,
  })
}

/** The same record as `getCurrentUser`, for an account whose id is already known. */
export async function getSettings(
  userId: string,
  options?: AxiosRequestConfig
): Promise<APIResponse<UserSettings>> {
  return await request<APIResponse<UserSettings>>(buildUserApiPath(userId, "get-settings"), {
    method: "GET",
    ...options,
  })
}
