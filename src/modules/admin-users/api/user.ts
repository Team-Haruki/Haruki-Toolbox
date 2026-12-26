import { request, unwrapUpdatedData } from "@/core/http/call-api"
import type { QueryParams } from "@/core/http/query"
import { BASE, userBase } from "@/modules/admin-users/api/shared"
import { withSoftDeleteFlag } from "@/modules/admin-users/lib/soft-delete"
import { TranslatedError } from "@/lib/translated-error"
import { translate } from "@/shared/i18n"
import { readBatchOutcome } from "@/shared/lib/admin/batch-result"
import type {
  AdminBanResult,
  AdminForceLogoutResult,
  AdminResetPasswordResult,
  AdminUser,
  AdminUserBatchItem,
  AdminUserDetail,
  BatchOperationRequest,
  PaginatedResponse,
  ResetPasswordRequest,
  UserActivityResponse,
} from "@/types/admin"
import type { UserRole } from "@/types/common"
import type { APIResponse } from "@/types/response"

export async function getUsers(params?: QueryParams) {
  const res = await request<APIResponse<PaginatedResponse<AdminUser>>>("/api/admin/users", {
    method: "GET",
    params,
  })
  const data = unwrapUpdatedData(res, translate("adminUsers.management.toast.loadFailedTitle"))
  return Array.isArray(data.items) ? { ...data, items: data.items.map(withSoftDeleteFlag) } : data
}

export async function getUserDetail(userId: string) {
  const res = await request<APIResponse<AdminUserDetail>>(`${userBase(userId)}/detail`, { method: "GET" })
  return withSoftDeleteFlag(unwrapUpdatedData(res, translate("adminUsers.detail.toast.loadUserFailedTitle")))
}

export async function getUserActivity(userId: string, params?: QueryParams) {
  const res = await request<APIResponse<UserActivityResponse>>(`${userBase(userId)}/activity`, {
    method: "GET",
    params,
  })
  return unwrapUpdatedData(res, translate("adminUsers.detail.toast.loadActivityFailedTitle"))
}

export async function banUser(userId: string, reason?: string) {
  const res = await request<APIResponse<AdminBanResult>>(`${userBase(userId)}/ban`, {
    method: "PUT",
    data: reason ? { reason } : undefined,
  })
  return unwrapUpdatedData(res, translate("adminUsers.detail.toast.banFailedTitle"))
}

export function unbanUser(userId: string) {
  return request(`${userBase(userId)}/unban`, { method: "PUT" })
}

export async function forceLogout(userId: string) {
  const res = await request<APIResponse<AdminForceLogoutResult>>(`${userBase(userId)}/force-logout`, { method: "POST" })
  return unwrapUpdatedData(res, translate("adminUsers.detail.toast.forceLogoutFailedTitle"))
}

export function updateUserRole(userId: string, role: UserRole) {
  return request(`${userBase(userId)}/role`, {
    method: "PUT",
    data: { role },
  })
}

export async function deleteUser(userId: string, confirmUserId: string) {
  const response = await request<APIResponse<{ userId: string; deleted: boolean }>>(`${userBase(userId)}/permanent`, {
    method: "DELETE", data: { confirmUserId },
  })
  const message = translate("adminUsers.detail.toast.deleteFailedTitle")
  const result = unwrapUpdatedData(response, message)
  if (result.deleted !== true || result.userId !== userId) throw new TranslatedError(message)
  return result
}

export function restoreUser(userId: string) {
  return request(`${userBase(userId)}/restore`, { method: "POST" })
}

export async function resetPassword(userId: string, data?: ResetPasswordRequest) {
  const res = await request<APIResponse<AdminResetPasswordResult>>(`${userBase(userId)}/reset-password`, {
    method: "POST",
    data,
  })
  return unwrapUpdatedData(res, translate("adminUsers.detail.toast.resetPasswordFailedTitle"))
}

interface EmailUpdateAnswer {
  userId: string
  email: string
  verified: boolean
  changeUnconfirmed?: boolean
  /** The kinds of Kratos that still work. Missing when it could not be asked. */
  remainingSignInMethods?: string[]
}

/** The response says only in its message that the user's sessions were left behind. */
export async function updateUserEmail(userId: string, email: string) {
  const res = await request<APIResponse<EmailUpdateAnswer>>(`${userBase(userId)}/email`, {
    method: "PUT",
    data: { email },
  })
  return {
    clearedSessions: !/failed to clear user sessions/i.test(res.message ?? ""),
    changeUnconfirmed: res.updatedData?.changeUnconfirmed === true,
    remainingSignInMethods: res.updatedData?.remainingSignInMethods,
  }
}

/** Batch routes answer 200 with one outcome per user, whatever happened to them. */
async function requestBatch(action: string, data: object) {
  const path = `${BASE}/${action}`
  const res = await request<APIResponse<unknown>>(path, { method: "POST", data })
  return readBatchOutcome<AdminUserBatchItem>(res.updatedData, path)
}

export function batchBan(data: BatchOperationRequest) {
  return requestBatch("batch-ban", data)
}

export function batchUnban(data: Pick<BatchOperationRequest, "userIds">) {
  return requestBatch("batch-unban", data)
}

export function batchForceLogout(data: Pick<BatchOperationRequest, "userIds">) {
  return requestBatch("batch-force-logout", data)
}

export function batchRole(data: { userIds: string[]; role: UserRole }) {
  return requestBatch("batch-role", data)
}

export function batchAllowCNMysekai(data: { userIds: string[]; allowCNMysekai: boolean }) {
  return requestBatch("batch-allow-cn-mysekai", data)
}
