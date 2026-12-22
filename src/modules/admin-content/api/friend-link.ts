import { request, unwrapUpdatedData } from "@/core/http/call-api"
import { encodePathSegment } from "@/core/http/url"
import { normalizeExternalHttpUrl } from "@/lib/external-url"
import { asRecord, normalizeEntityId, readOptionalString, readString, readStringArray } from "@/lib/record-utils"
import { translate } from "@/shared/i18n"
import type { AdminFriendLink } from "@/types/admin"
import type { APIResponse } from "@/types/response"

const BASE = "/api/admin/content"

function normalizeFriendLink(value: unknown): AdminFriendLink | null {
  const link = asRecord(value)
  if (!link) return null

  const name = readString(link, ["name"]).trim()
  if (!name) return null

  const url = readOptionalString(link, ["url"])
  const tags = readStringArray(link, ["tags"])
  const rawSortOrder = link.sortOrder ?? link.sort_order
  const sortOrder = Number(rawSortOrder)

  return {
    id: String(normalizeEntityId(link.id)),
    name,
    description: readString(link, ["description", "detail"]),
    avatar: readString(link, ["avatar"]),
    url: url ? normalizeExternalHttpUrl(url) ?? url : "",
    tags: tags.length > 0 ? tags : undefined,
    sortOrder: Number.isFinite(sortOrder) ? sortOrder : 0,
  }
}

/** Every friend link. The backend answers in pages of 100 and names the next one in `nextPage`. */
export async function getFriendLinks() {
  const items: unknown[] = []
  let page: number | undefined
  do {
    const res = await request<APIResponse<{ items?: unknown[]; nextPage?: number }>>(`${BASE}/friend-links`, {
      method: "GET",
      params: page ? { page } : undefined,
    })
    const updatedData = unwrapUpdatedData(res, translate("adminContent.toast.loadLinksFailedTitle"))
    if (Array.isArray(updatedData.items)) items.push(...updatedData.items)
    const next = Number(updatedData.nextPage)
    page = next > (page ?? 1) ? next : undefined
  } while (page)
  return items
    .map((item) => normalizeFriendLink(item))
    .filter((item): item is AdminFriendLink => item !== null)
}

export function createFriendLink(data: Omit<AdminFriendLink, "id">) {
  return request(`${BASE}/friend-links`, { method: "POST", data })
}

export function updateFriendLink(id: string, data: Partial<AdminFriendLink>) {
  return request(`${BASE}/friend-links/${encodePathSegment(id)}`, { method: "PUT", data })
}

export function deleteFriendLink(id: string) {
  return request(`${BASE}/friend-links/${encodePathSegment(id)}`, { method: "DELETE" })
}
