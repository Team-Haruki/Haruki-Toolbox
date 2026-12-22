import { describe, expect, test } from "bun:test"
import { makeSekaiMasterFileKey, makeSekaiMusicMetasKey, omitLostRecords } from "./cache"
import type { SekaiRegionCacheMeta } from "./types"

const META: SekaiRegionCacheMeta = {
  region: "jp",
  master: {
    repo: "registry",
    dataVersion: "1",
    displayVersion: "1",
    fetchVersion: "v1",
    cdnVersion: null,
    files: ["cards", "events"],
    updatedAt: 1,
  },
  musicMetas: {
    url: "https://example.invalid/music_metas.json",
    pairedMasterDisplayVersion: "1",
    etag: null,
    lastModified: null,
    contentLength: null,
    updatedAt: 1,
  },
}

describe("omitLostRecords", () => {
  test("keeps the listing as it is while every record is stored", () => {
    expect(omitLostRecords(META, new Set([
      makeSekaiMasterFileKey("jp", "v1", "cards"),
      makeSekaiMasterFileKey("jp", "v1", "events"),
      makeSekaiMusicMetasKey("jp"),
    ]))).toEqual(META)
  })

  test("does not list a file whose record is gone, nor one stored for another version", () => {
    const meta = omitLostRecords(META, new Set([
      makeSekaiMasterFileKey("jp", "v1", "events"),
      makeSekaiMasterFileKey("jp", "v0", "cards"),
    ]))
    expect(meta.master?.files).toEqual(["events"])
    expect(meta.master?.fetchVersion).toBe("v1")
    expect(meta.musicMetas).toBeNull()
  })

  test("accepts a region without master data", () => {
    expect(omitLostRecords({ ...META, master: null }, new Set()).master).toBeNull()
  })
})
