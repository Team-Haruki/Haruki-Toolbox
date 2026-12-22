/**
 * A user's playlists as the backend stores them. A playlist belongs to no
 * server: an item names a song by `musicId` (shared by every server that
 * has the song) and remembers the server it was added from, where the song
 * is known to exist.
 */
import type { SekaiRegion } from "@/types"
import type { QueueItem } from "@/modules/music-library/player/play-queue"

export type PlaylistKind = "normal" | "favorites"

export type PlaylistItem = {
  musicId: number
  /** A pinned vocal version; null plays the listener's preferred kind. */
  vocalId: number | null
  /** The server the song was added from. */
  region: SekaiRegion
  addedAt: string | null
}

export type PlaylistCoverItem = Pick<PlaylistItem, "musicId" | "region">

export type PlaylistSummary = {
  id: string
  name: string
  /** `favorites` is the one built-in list behind the heart button: never renamed or deleted. */
  kind: PlaylistKind
  itemCount: number
  /** The first songs, for the cover. */
  coverItems: PlaylistCoverItem[]
  /** Sent back when reordering, so a list changed elsewhere is not overwritten. */
  revision: number
  createdAt: string | null
  updatedAt: string | null
  /** Only on a list asked about one song. */
  containsMusic: boolean | null
}

export type PlaylistDetail = PlaylistSummary & {
  items: PlaylistItem[]
}

export type PlaylistLimits = {
  maxPlaylists: number
  maxItemsPerPlaylist: number
}

export type PlaylistList = {
  items: PlaylistSummary[]
  limits: PlaylistLimits
}

export type PlaylistAddResult = {
  added: number[]
  /** Songs that were already in the playlist. */
  skipped: number[]
  playlist: PlaylistSummary | null
}

/** What a new item is made of. */
export type PlaylistItemInput = Pick<PlaylistItem, "musicId" | "region"> & { vocalId?: number | null }

export const DEFAULT_PLAYLIST_LIMITS: PlaylistLimits = { maxPlaylists: 100, maxItemsPerPlaylist: 1000 }
export const PLAYLIST_NAME_MAX_LENGTH = 40
/** The id every endpoint accepts for the caller's favorites. */
export const FAVORITES_PLAYLIST_ID = "favorites"

const REGIONS: readonly string[] = ["jp", "en", "tw", "kr", "cn"]

function isRecord(value: unknown): value is Record<string, unknown> {
  return value != null && typeof value === "object" && !Array.isArray(value)
}

function positiveInteger(value: unknown): number | null {
  return typeof value === "number" && Number.isInteger(value) && value > 0 ? value : null
}

function count(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 ? Math.floor(value) : 0
}

function timestamp(value: unknown): string | null {
  return typeof value === "string" && value ? value : null
}

function region(value: unknown): SekaiRegion | null {
  return typeof value === "string" && REGIONS.includes(value) ? value as SekaiRegion : null
}

function musicIds(value: unknown): number[] {
  return Array.isArray(value) ? value.filter((id): id is number => positiveInteger(id) != null) : []
}

export function normalizePlaylistItem(raw: unknown): PlaylistItem | null {
  if (!isRecord(raw)) {
    return null
  }
  const musicId = positiveInteger(raw.musicId)
  const itemRegion = region(raw.region)
  if (musicId == null || itemRegion == null) {
    return null
  }
  return { musicId, vocalId: positiveInteger(raw.vocalId), region: itemRegion, addedAt: timestamp(raw.addedAt) }
}

export function normalizePlaylistSummary(raw: unknown): PlaylistSummary | null {
  if (!isRecord(raw)) {
    return null
  }
  // Ids are opaque: a number is accepted and kept as text.
  const id = typeof raw.id === "string" ? raw.id : typeof raw.id === "number" ? String(raw.id) : ""
  if (!id) {
    return null
  }
  const coverItems: PlaylistCoverItem[] = []
  for (const entry of Array.isArray(raw.coverItems) ? raw.coverItems : []) {
    const item = normalizePlaylistItem(entry)
    if (item) {
      coverItems.push({ musicId: item.musicId, region: item.region })
    }
  }
  return {
    id,
    name: typeof raw.name === "string" ? raw.name : "",
    kind: raw.kind === "favorites" ? "favorites" : "normal",
    itemCount: count(raw.itemCount),
    coverItems,
    revision: count(raw.revision),
    createdAt: timestamp(raw.createdAt),
    updatedAt: timestamp(raw.updatedAt),
    containsMusic: typeof raw.containsMusic === "boolean" ? raw.containsMusic : null,
  }
}

export function normalizePlaylistDetail(raw: unknown): PlaylistDetail | null {
  const summary = normalizePlaylistSummary(raw)
  if (!summary || !isRecord(raw)) {
    return null
  }
  const items: PlaylistItem[] = []
  const seen = new Set<number>()
  for (const entry of Array.isArray(raw.items) ? raw.items : []) {
    const item = normalizePlaylistItem(entry)
    if (item && !seen.has(item.musicId)) {
      seen.add(item.musicId)
      items.push(item)
    }
  }
  return { ...summary, itemCount: items.length, items }
}

export function normalizePlaylistList(raw: unknown): PlaylistList {
  const record = isRecord(raw) ? raw : {}
  const items: PlaylistSummary[] = []
  for (const entry of Array.isArray(record.items) ? record.items : []) {
    const summary = normalizePlaylistSummary(entry)
    if (summary) {
      items.push(summary)
    }
  }
  const limits = isRecord(record.limits) ? record.limits : {}
  return {
    items,
    limits: {
      maxPlaylists: positiveInteger(limits.maxPlaylists) ?? DEFAULT_PLAYLIST_LIMITS.maxPlaylists,
      maxItemsPerPlaylist: positiveInteger(limits.maxItemsPerPlaylist) ?? DEFAULT_PLAYLIST_LIMITS.maxItemsPerPlaylist,
    },
  }
}

export function normalizePlaylistAddResult(raw: unknown): PlaylistAddResult {
  const record = isRecord(raw) ? raw : {}
  return {
    added: musicIds(record.added),
    skipped: musicIds(record.skipped),
    playlist: normalizePlaylistSummary(record.playlist),
  }
}

export type PlaylistNameProblem = "empty" | "tooLong"

/** Counted in characters, as the backend does, so an emoji is one. */
export function validatePlaylistName(name: string): PlaylistNameProblem | null {
  const length = [...name.trim()].length
  if (length === 0) {
    return "empty"
  }
  return length > PLAYLIST_NAME_MAX_LENGTH ? "tooLong" : null
}

/** The body of a request that adds items. */
export function toPlaylistItemPayload(item: PlaylistItemInput): { musicId: number; region: SekaiRegion; vocalId?: number } {
  return item.vocalId != null
    ? { musicId: item.musicId, region: item.region, vocalId: item.vocalId }
    : { musicId: item.musicId, region: item.region }
}

/**
 * The playlist as a play queue. Each song is played from `preferred` when
 * that server has it (`hasSong`), else from the server it was added on.
 */
export function playlistItemsToQueue(
  items: readonly PlaylistItem[],
  preferred: SekaiRegion,
  hasSong: (musicId: number) => boolean,
): QueueItem[] {
  return items.map((item) => ({
    region: hasSong(item.musicId) ? preferred : item.region,
    musicId: item.musicId,
    vocalId: item.vocalId,
  }))
}
