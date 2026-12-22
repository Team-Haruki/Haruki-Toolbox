import { readUpdatedItems, request, unwrapUpdatedData } from "@/core/http/call-api"
import { encodePathSegment } from "@/core/http/url"
import { normalizeAuthorizedSocialPlatform, userBase } from "@/modules/admin-users/api/shared"
import { MAX_AUTHORIZED_SOCIAL_SLOTS, pickFreeSocialSlot } from "@/modules/admin-users/lib/social-slot"
import { translate } from "@/shared/i18n"
import type { EntityId } from "@/types/common"
import type { SocialPlatform } from "@/types/social-platform"
import type { APIResponse } from "@/types/response"
import type { UnknownRecord } from "@/lib/record-utils"
import { TranslatedError } from "@/lib/translated-error"

export async function getAuthorizedSocialPlatforms(userId: string) {
  const res = await request<APIResponse<{ total?: number; items?: UnknownRecord[] }>>(
    `${userBase(userId)}/authorized-social-platforms`,
    { method: "GET" }
  )
  const updatedData = unwrapUpdatedData(res, translate("adminUsers.detail.toast.loadAuthSocialFailedTitle"))
  const items = readUpdatedItems(updatedData)
  return items.map((item) => normalizeAuthorizedSocialPlatform(item))
}

export function updateAuthorizedSocialPlatform(
  userId: string,
  platformId: EntityId,
  data: { platform: SocialPlatform; userId: string; comment?: string }
) {
  const normalizedId = encodePathSegment(platformId)
  return request<APIResponse<{ platformId?: number; created?: boolean }>>(
    `${userBase(userId)}/authorized-social-platforms/${normalizedId}`,
    { method: "PUT", data }
  )
}

/**
 * Adds an account. The backend has no route for that alone: the PUT creates
 * the slot it names, but overwrites one in use. The slot is therefore picked
 * from the list as it is now, which narrows that down without ruling it out:
 * somebody can add an entry in between, and the list leaves out old entries
 * over today's length limits. `created: false` tells the caller that an entry
 * was replaced; the backend then keeps the `allowFastVerification` it had.
 */
export async function createAuthorizedSocialPlatform(
  userId: string,
  data: { platform: SocialPlatform; userId: string; comment?: string }
): Promise<{ created: boolean }> {
  const slot = pickFreeSocialSlot(await getAuthorizedSocialPlatforms(userId))
  if (slot === null) {
    throw new TranslatedError(translate("adminUsers.detail.toast.authSocialFull", { max: MAX_AUTHORIZED_SOCIAL_SLOTS }))
  }
  const res = await updateAuthorizedSocialPlatform(userId, slot, data)
  return { created: res.updatedData?.created !== false }
}

export function deleteAuthorizedSocialPlatform(userId: string, platformId: EntityId) {
  const normalizedId = encodePathSegment(platformId)
  return request(`${userBase(userId)}/authorized-social-platforms/${normalizedId}`, {
    method: "DELETE",
  })
}
