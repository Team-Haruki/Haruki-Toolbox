import { request, unwrapUpdatedData } from "@/core/http/call-api"
import { buildUserApiPath } from "@/core/http/path"
import type { APIResponse } from "@/types"
import {
  normalizePlaylistAddResult,
  normalizePlaylistDetail,
  normalizePlaylistList,
  normalizePlaylistSummary,
  toPlaylistItemPayload,
  type PlaylistAddResult,
  type PlaylistDetail,
  type PlaylistItemInput,
  type PlaylistList,
  type PlaylistSummary,
} from "@/modules/music-library/lib/playlists"

const base = (userId: string, ...segments: Array<string | number>) => buildUserApiPath(userId, "playlists", ...segments)

function required<T>(value: T | null): T {
  if (value == null) {
    // Named in `backend-messages`, so the user reads it in their language.
    throw new Error("playlist response is incomplete")
  }
  return value
}

/** Every playlist of the user, favorites first. With `musicId`, each one says whether it holds that song. */
export async function listPlaylists(userId: string, musicId?: number): Promise<PlaylistList> {
  const response = await request<APIResponse<unknown>>(base(userId), {
    method: "GET",
    params: musicId != null ? { musicId } : undefined,
  })
  return normalizePlaylistList(unwrapUpdatedData(response))
}

export async function getPlaylist(userId: string, playlistId: string): Promise<PlaylistDetail> {
  const response = await request<APIResponse<unknown>>(base(userId, playlistId), { method: "GET" })
  return required(normalizePlaylistDetail(unwrapUpdatedData(response)))
}

export async function createPlaylist(userId: string, name: string, items: readonly PlaylistItemInput[] = []): Promise<PlaylistDetail> {
  const response = await request<APIResponse<unknown>>(base(userId), {
    method: "POST",
    data: items.length > 0 ? { name, items: items.map(toPlaylistItemPayload) } : { name },
  })
  return required(normalizePlaylistDetail(unwrapUpdatedData(response)))
}

export async function renamePlaylist(userId: string, playlistId: string, name: string): Promise<PlaylistSummary> {
  const response = await request<APIResponse<unknown>>(base(userId, playlistId), { method: "PATCH", data: { name } })
  return required(normalizePlaylistSummary(unwrapUpdatedData(response)))
}

export async function deletePlaylist(userId: string, playlistId: string): Promise<void> {
  await request<APIResponse<unknown>>(base(userId, playlistId), { method: "DELETE" })
}

export async function addPlaylistItems(userId: string, playlistId: string, items: readonly PlaylistItemInput[]): Promise<PlaylistAddResult> {
  const response = await request<APIResponse<unknown>>(base(userId, playlistId, "items"), {
    method: "POST",
    data: { items: items.map(toPlaylistItemPayload) },
  })
  return normalizePlaylistAddResult(unwrapUpdatedData(response))
}

export async function removePlaylistItem(userId: string, playlistId: string, musicId: number): Promise<PlaylistSummary> {
  const response = await request<APIResponse<unknown>>(base(userId, playlistId, "items", musicId), { method: "DELETE" })
  return required(normalizePlaylistSummary(unwrapUpdatedData(response)))
}

/** `musicIds` is the whole playlist in its new order; a stale `revision` is refused with 409. */
export async function reorderPlaylist(userId: string, playlistId: string, revision: number, musicIds: readonly number[]): Promise<PlaylistDetail> {
  const response = await request<APIResponse<unknown>>(base(userId, playlistId, "items", "order"), {
    method: "PUT",
    data: { revision, musicIds },
  })
  return required(normalizePlaylistDetail(unwrapUpdatedData(response)))
}
