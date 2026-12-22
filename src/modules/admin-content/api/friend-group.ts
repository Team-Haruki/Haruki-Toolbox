import { request, unwrapUpdatedData } from "@/core/http/call-api"
import { encodePathSegment } from "@/core/http/url"
import { normalizeExternalHttpUrl } from "@/lib/external-url"
import { asRecord, normalizeEntityId, readOptionalString, readString, type UnknownRecord } from "@/lib/record-utils"
import { translate } from "@/shared/i18n"
import type { AdminFriendGroup, AdminFriendGroupItem } from "@/types/admin"
import type { APIResponse } from "@/types/response"

const BASE = "/api/admin/content"

function readSortOrder(record: UnknownRecord): number {
  const raw = record.sortOrder ?? record.sort_order
  const value = Number(raw)
  return Number.isFinite(value) ? value : 0
}

function normalizeFriendGroupItem(value: unknown): AdminFriendGroupItem | null {
  const item = asRecord(value)
  if (!item) return null

  const name = readString(item, ["name"]).trim()
  if (!name) return null

  const url = readOptionalString(item, ["url"])

  return {
    id: normalizeEntityId(item.id),
    name,
    avatar: readString(item, ["avatar"]),
    bg: readString(item, ["bg"]),
    groupInfo: readOptionalString(item, ["groupInfo", "group_info"]),
    detail: readOptionalString(item, ["detail", "description"]),
    url: url ? normalizeExternalHttpUrl(url) ?? undefined : undefined,
    sortOrder: readSortOrder(item),
  }
}

function normalizeFriendGroup(value: unknown): AdminFriendGroup | null {
  const group = asRecord(value)
  if (!group) return null

  const normalizedGroup = readString(group, ["group", "name"]).trim()
  if (!normalizedGroup) return null

  const rawItems = Array.isArray(group.groupList)
    ? group.groupList
    : Array.isArray(group.group_list)
      ? group.group_list
      : []

  return {
    id: normalizeEntityId(group.id),
    group: normalizedGroup,
    sortOrder: readSortOrder(group),
    groupList: rawItems
      .map((item) => normalizeFriendGroupItem(item))
      .filter((item): item is AdminFriendGroupItem => item !== null),
  }
}

export async function getFriendGroups() {
  const res = await request<APIResponse<{ items: AdminFriendGroup[] }>>(`${BASE}/friend-groups`, { method: "GET" })
  const updatedData = unwrapUpdatedData(res, translate("adminContent.toast.loadGroupsFailedTitle"))
  const items = Array.isArray(updatedData.items) ? updatedData.items : []
  return items
    .map((item) => normalizeFriendGroup(item))
    .filter((item): item is AdminFriendGroup => item !== null)
}

export function createFriendGroup(data: Omit<AdminFriendGroup, "id" | "groupList">) {
  return request(`${BASE}/friend-groups`, { method: "POST", data })
}

export function updateFriendGroup(groupId: string, data: Omit<AdminFriendGroup, "id" | "groupList">) {
  return request(`${BASE}/friend-groups/${encodePathSegment(groupId)}`, { method: "PUT", data })
}

export function deleteFriendGroup(groupId: string) {
  return request(`${BASE}/friend-groups/${encodePathSegment(groupId)}`, { method: "DELETE" })
}

/**
 * `linkKept` is false when the item was saved without its link: backends up to
 * v9.8.1 have no column for it and drop the field without an error.
 */
type SavedFriendGroupItem = { linkKept: boolean }

function readSavedItem(res: APIResponse<{ item?: { url?: string } }>, sentUrl: string | undefined): SavedFriendGroupItem {
  return { linkKept: !sentUrl || !!res.updatedData?.item?.url }
}

export async function createFriendGroupItem(groupId: string, data: Omit<AdminFriendGroupItem, "id">) {
  const path = `${BASE}/friend-groups/${encodePathSegment(groupId)}/items`
  return readSavedItem(await request(path, { method: "POST", data }), data.url)
}

export async function updateFriendGroupItem(groupId: string, itemId: string, data: Partial<AdminFriendGroupItem>) {
  const path = `${BASE}/friend-groups/${encodePathSegment(groupId)}/items/${encodePathSegment(itemId)}`
  return readSavedItem(await request(path, { method: "PUT", data }), data.url)
}

export function deleteFriendGroupItem(groupId: string, itemId: string) {
  return request(`${BASE}/friend-groups/${encodePathSegment(groupId)}/items/${encodePathSegment(itemId)}`, { method: "DELETE" })
}
