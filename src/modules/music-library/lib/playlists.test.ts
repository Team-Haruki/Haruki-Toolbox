import { describe, expect, it } from "bun:test"
import {
  DEFAULT_PLAYLIST_LIMITS,
  normalizePlaylistAddResult,
  normalizePlaylistDetail,
  normalizePlaylistList,
  normalizePlaylistSummary,
  playlistItemsToQueue,
  toPlaylistItemPayload,
  validatePlaylistName,
  type PlaylistItem,
} from "./playlists"

const summary = {
  id: "pl_1",
  name: "Practice",
  kind: "normal",
  itemCount: 2,
  coverItems: [{ musicId: 1, region: "jp" }, { musicId: 11001, region: "cn" }, { musicId: 0, region: "jp" }, { musicId: 3, region: "moon" }],
  revision: 4,
  createdAt: "2026-12-10T00:00:00Z",
  updatedAt: "2026-12-10T01:00:00Z",
}

describe("normalizePlaylistSummary", () => {
  it("reads a summary and drops broken cover items", () => {
    expect(normalizePlaylistSummary(summary)).toEqual({
      id: "pl_1",
      name: "Practice",
      kind: "normal",
      itemCount: 2,
      coverItems: [{ musicId: 1, region: "jp" }, { musicId: 11001, region: "cn" }],
      revision: 4,
      createdAt: "2026-12-10T00:00:00Z",
      updatedAt: "2026-12-10T01:00:00Z",
      containsMusic: null,
    })
  })

  it("keeps a numeric id as text and reads the membership flag", () => {
    const parsed = normalizePlaylistSummary({ ...summary, id: 42, kind: "favorites", containsMusic: true })
    expect(parsed?.id).toBe("42")
    expect(parsed?.kind).toBe("favorites")
    expect(parsed?.containsMusic).toBe(true)
  })

  it("is null without an id", () => {
    expect(normalizePlaylistSummary({ ...summary, id: "" })).toBeNull()
    expect(normalizePlaylistSummary(null)).toBeNull()
  })
})

describe("normalizePlaylistDetail", () => {
  it("keeps valid items once each, and counts what it kept", () => {
    const detail = normalizePlaylistDetail({
      ...summary,
      itemCount: 9,
      items: [
        { musicId: 1, vocalId: null, region: "jp", addedAt: "2026-12-10T00:00:00Z" },
        { musicId: 2, vocalId: 7, region: "en" },
        { musicId: 1, vocalId: 3, region: "jp" },
        { musicId: 5, region: "atlantis" },
        "junk",
      ],
    })
    expect(detail?.items).toEqual([
      { musicId: 1, vocalId: null, region: "jp", addedAt: "2026-12-10T00:00:00Z" },
      { musicId: 2, vocalId: 7, region: "en", addedAt: null },
    ])
    expect(detail?.itemCount).toBe(2)
  })
})

describe("normalizePlaylistList", () => {
  it("reads items and limits", () => {
    const list = normalizePlaylistList({ items: [summary, { name: "no id" }], total: 2, limits: { maxPlaylists: 5, maxItemsPerPlaylist: 50 } })
    expect(list.items.map((item) => item.id)).toEqual(["pl_1"])
    expect(list.limits).toEqual({ maxPlaylists: 5, maxItemsPerPlaylist: 50 })
  })

  it("falls back to the default limits", () => {
    expect(normalizePlaylistList(null)).toEqual({ items: [], limits: DEFAULT_PLAYLIST_LIMITS })
  })
})

describe("normalizePlaylistAddResult", () => {
  it("reads what was added and what was already there", () => {
    expect(normalizePlaylistAddResult({ added: [3, "x"], skipped: [1], playlist: summary })).toMatchObject({
      added: [3],
      skipped: [1],
      playlist: { id: "pl_1" },
    })
    expect(normalizePlaylistAddResult(undefined)).toEqual({ added: [], skipped: [], playlist: null })
  })
})

describe("validatePlaylistName", () => {
  it("wants one to forty characters after trimming", () => {
    expect(validatePlaylistName("  ")).toBe("empty")
    expect(validatePlaylistName(" a ")).toBeNull()
    expect(validatePlaylistName("あ".repeat(40))).toBeNull()
    expect(validatePlaylistName("あ".repeat(41))).toBe("tooLong")
  })

  it("counts an emoji as one character", () => {
    expect(validatePlaylistName("🎵".repeat(40))).toBeNull()
  })
})

describe("toPlaylistItemPayload", () => {
  it("leaves an unpinned version out", () => {
    expect(toPlaylistItemPayload({ musicId: 1, region: "jp", vocalId: null })).toEqual({ musicId: 1, region: "jp" })
    expect(toPlaylistItemPayload({ musicId: 1, region: "jp", vocalId: 9 })).toEqual({ musicId: 1, region: "jp", vocalId: 9 })
  })
})

describe("playlistItemsToQueue", () => {
  const items: PlaylistItem[] = [
    { musicId: 1, vocalId: null, region: "jp", addedAt: null },
    { musicId: 11001, vocalId: 5, region: "cn", addedAt: null },
  ]

  it("plays from the viewer's server when it has the song, else from where it was added", () => {
    expect(playlistItemsToQueue(items, "en", (musicId) => musicId === 1)).toEqual([
      { region: "en", musicId: 1, vocalId: null },
      { region: "cn", musicId: 11001, vocalId: 5 },
    ])
  })
})
