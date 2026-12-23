import { describe, expect, it } from "bun:test"
import {
  buildMusicJacketAssetPath,
  buildMusicLongAudioAssetPath,
  resolveMusicJacketUrl,
  resolveMusicLongAudioUrl,
  smallMusicJacketUrls,
} from "./music-assets"
import {
  MUSIC_DIFFICULTIES,
  MUSIC_DIFFICULTY_COLORS,
  isMusicDifficulty,
  normalizeMusicDifficulty,
} from "./music-difficulties"

describe("buildMusicJacketAssetPath", () => {
  it("builds the verified jacket path pattern", () => {
    expect(buildMusicJacketAssetPath("jacket_s_001")).toBe(
      "startapp/music/jacket/jacket_s_001/jacket_s_001.png",
    )
  })

  it("returns null for blank asset bundle names", () => {
    expect(buildMusicJacketAssetPath("")).toBeNull()
    expect(buildMusicJacketAssetPath("   ")).toBeNull()
  })
})

describe("resolveMusicJacketUrl", () => {
  it("resolves a full region asset URL", () => {
    expect(resolveMusicJacketUrl("kr", "jacket_s_001", "china_cdn")).toBe(
      "https://sekai-assets-cn03-she01-cdn.haruki.seiunx.com/kr-assets/startapp/music/jacket/jacket_s_001/jacket_s_001.png",
    )
  })

  it("returns null when the asset bundle name is missing", () => {
    expect(resolveMusicJacketUrl("jp", "")).toBeNull()
  })
})

describe("smallMusicJacketUrls", () => {
  it("asks for the game's small copy before the jacket itself", () => {
    const jacket = resolveMusicJacketUrl("cn", "jacket_s_001", "global")
    expect(smallMusicJacketUrls(jacket)).toEqual([
      "https://sekai-assets-haruki.seiunx.net/cn-assets/startapp/thumbnail/music_jacket/jacket_s_001.png",
      "https://sekai-assets-haruki.seiunx.net/cn-assets/startapp/music/jacket/jacket_s_001/jacket_s_001.png",
    ])
  })

  it("keeps an address of another kind and has nothing for a missing one", () => {
    expect(smallMusicJacketUrls("https://example.test/a.png")).toEqual(["https://example.test/a.png"])
    expect(smallMusicJacketUrls(null)).toEqual([])
  })
})

describe("music long audio urls", () => {
  it("builds the verified long-audio path pattern", () => {
    expect(buildMusicLongAudioAssetPath("an_0006_01")).toBe(
      "ondemand/music/long/an_0006_01/an_0006_01.mp3",
    )
    expect(buildMusicLongAudioAssetPath("  ")).toBeNull()
  })

  it("resolves a full region asset URL and rejects blank names", () => {
    expect(resolveMusicLongAudioUrl("jp", "0001_01", "china_cdn")).toBe(
      "https://sekai-assets-cn03-she01-cdn.haruki.seiunx.com/jp-assets/ondemand/music/long/0001_01/0001_01.mp3",
    )
    expect(resolveMusicLongAudioUrl("jp", "")).toBeNull()
  })
})

describe("music difficulties", () => {
  it("covers all six difficulties with colors", () => {
    expect(MUSIC_DIFFICULTIES).toEqual(["easy", "normal", "hard", "expert", "master", "append"])
    for (const difficulty of MUSIC_DIFFICULTIES) {
      expect(MUSIC_DIFFICULTY_COLORS[difficulty]).toMatch(/^#[0-9A-F]{6}$/i)
    }
  })

  it("validates and normalizes difficulty values", () => {
    expect(isMusicDifficulty("master")).toBe(true)
    expect(isMusicDifficulty("ultra")).toBe(false)
    expect(normalizeMusicDifficulty(" Expert ")).toBe("expert")
    expect(normalizeMusicDifficulty(42)).toBeNull()
  })
})
