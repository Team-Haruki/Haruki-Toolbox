import { describe, expect, it } from "bun:test"
import {
  formatSekaiMasterVersionLabel,
  manifestListsSekaiMasterFile,
  normalizeSekaiMasterVersionInfo,
  resolveCardAttrIconUrl,
  resolveCharacterIconUrl,
  resolveMySekaiCanvasIconUrl,
  resolvePjsk3dRuntimeBaseUrl,
  resolvePjsk3dRuntimeFallbackBaseUrl,
  resolveSekaiAssetFallbackRootUrl,
  SEKAI_ASSET_ENDPOINT_ROOTS,
  resolveRarityTrainingIconUrl,
  resolveSekaiMasterFetchVersion,
  resolveSekaiMasterFileUrl,
  resolveSekaiMasterVersionUrl,
  resolveSekaiCardThumbnailUrl,
  resolveSekaiMusicMetasUrl,
} from "./data-sources"

const EVENTS_SHA = "964435fc0cbde3934ea91d389f292f87633e77c5815dca0da6f4e1648a23bc37"
const CONTENT_HASH = "340301d8014615b16d25976083546c36774a0d2b400b2d54486dff3bce5880e7"

function legacyVersionInfo(dataVersion: string, cdnVersion: string | null) {
  return { dataVersion, cdnVersion, contentHash: null, files: {} }
}

describe("Sekai data source helpers", () => {
  it("fetches master data from the host index.html connects to ahead", async () => {
    const page = await Bun.file(new URL("../../../index.html", import.meta.url)).text()
    const { origin } = new URL(resolveSekaiMasterVersionUrl("jp"))
    expect(page).toContain(`<link rel="preconnect" href="${origin}" crossorigin />`)
  })

  it("uses dataVersion for JP and EN master files without a manifest hash", () => {
    const versionInfo = legacyVersionInfo("2026052001", "cdn-1")
    expect(resolveSekaiMasterFetchVersion("jp", versionInfo)).toBe("2026052001")
    expect(resolveSekaiMasterFetchVersion("en", versionInfo)).toBe("2026052001")
  })

  it("uses cdnVersion for TW, KR, and CN master files when available", () => {
    const versionInfo = legacyVersionInfo("2026052001", "cdn-1")
    expect(resolveSekaiMasterFetchVersion("tw", versionInfo)).toBe("cdn-1")
    expect(resolveSekaiMasterFetchVersion("kr", versionInfo)).toBe("cdn-1")
    expect(resolveSekaiMasterFetchVersion("cn", versionInfo)).toBe("cdn-1")
  })

  it("keys the cache by the registry contentHash whenever the manifest carries one", () => {
    const versionInfo = { ...legacyVersionInfo("2026052001", "cdn-1"), contentHash: CONTENT_HASH }
    expect(resolveSekaiMasterFetchVersion("jp", versionInfo)).toBe(CONTENT_HASH)
    expect(resolveSekaiMasterFetchVersion("cn", versionInfo)).toBe(CONTENT_HASH)
  })

  it("formats user-facing master versions by region", () => {
    expect(formatSekaiMasterVersionLabel("jp", "6.5.0.51", "123")).toBe("6.5.0.51")
    expect(formatSekaiMasterVersionLabel("en", "6.5.0.51", "123")).toBe("6.5.0.51")
    expect(formatSekaiMasterVersionLabel("tw", "6.0.0.33", "145")).toBe("6.0.0.33 (145)")
    expect(formatSekaiMasterVersionLabel("kr", "6.0.0.33", "145")).toBe("6.0.0.33 (145)")
    expect(formatSekaiMasterVersionLabel("cn", "6.0.0.33", "145")).toBe("6.0.0.33 (145)")
  })

  it("builds the registry manifest URL and master file URLs", () => {
    expect(resolveSekaiMasterVersionUrl("jp", 1)).toBe(
      "https://sekai-api-cdn.haruki.seiunx.com/v1/master/jp/current?t=1000000",
    )
    // Files the manifest lists resolve to the immutable blob.
    const manifest = {
      ...legacyVersionInfo("1", "2"),
      contentHash: CONTENT_HASH,
      files: { events: EVENTS_SHA },
    }
    expect(resolveSekaiMasterFileUrl("cn", "events.json", manifest)).toBe(
      `https://sekai-api-cdn.haruki.seiunx.com/v1/master/cn/blob/${EVENTS_SHA}`,
    )
    // Unlisted files and legacy manifests fall back to the mutable pointer.
    expect(resolveSekaiMasterFileUrl("cn", "resourceBoxes", manifest)).toBe(
      `https://sekai-api-cdn.haruki.seiunx.com/v1/master/cn/files/resourceBoxes.json?version=${CONTENT_HASH}`,
    )
    expect(resolveSekaiMasterFileUrl("cn", "events.json", legacyVersionInfo("1", "2"))).toBe(
      "https://sekai-api-cdn.haruki.seiunx.com/v1/master/cn/files/events.json?version=2",
    )
    expect(resolveSekaiMasterFileUrl("jp", "cards", "v-9")).toBe(
      "https://sekai-api-cdn.haruki.seiunx.com/v1/master/jp/files/cards.json?version=v-9",
    )
  })

  it("reports manifest membership only when the manifest lists files", () => {
    const manifest = { ...legacyVersionInfo("1", null), files: { events: EVENTS_SHA } }
    expect(manifestListsSekaiMasterFile(manifest, "events.json")).toBe(true)
    expect(manifestListsSekaiMasterFile(manifest, "resourceBoxes")).toBe(false)
    expect(manifestListsSekaiMasterFile(legacyVersionInfo("1", null), "events")).toBeNull()
  })

  it("ignores inherited object keys when reading the manifest", () => {
    const manifest = { ...legacyVersionInfo("1", "2"), contentHash: CONTENT_HASH, files: { events: EVENTS_SHA } }
    expect(manifestListsSekaiMasterFile(manifest, "toString")).toBe(false)
    expect(manifestListsSekaiMasterFile(manifest, "constructor")).toBe(false)
    expect(resolveSekaiMasterFileUrl("cn", "toString", manifest)).toBe(
      `https://sekai-api-cdn.haruki.seiunx.com/v1/master/cn/files/toString.json?version=${CONTENT_HASH}`,
    )
  })

  it("builds music metas URLs with optional cache keys", () => {
    expect(resolveSekaiMusicMetasUrl("jp")).toBe(
      "https://sekai-api-cdn.haruki.seiunx.com/v1/metas/jp/music_metas.json",
    )
    expect(resolveSekaiMusicMetasUrl("tw", "etag 1")).toBe(
      "https://sekai-api-cdn.haruki.seiunx.com/v1/metas/tw/music_metas.json?v=etag%201",
    )
  })

  it("normalizes registry manifests, legacy payloads, and character icon URLs", () => {
    expect(normalizeSekaiMasterVersionInfo({ dataVersion: 123, cdnVersion: "" })).toEqual({
      dataVersion: "123",
      cdnVersion: null,
      contentHash: null,
      files: {},
    })
    expect(
      normalizeSekaiMasterVersionInfo({
        server: "cn",
        dataVersion: "6.0.0.58",
        cdnVersion: 167,
        contentHash: ` ${CONTENT_HASH} `,
        gitCommit: "14abed6c",
        files: [
          { name: "events.json", size: 5502, sha256: EVENTS_SHA },
          { name: "broken.json", size: 1 },
          { name: "bad.json", size: 1, sha256: "not-a-digest" },
          "junk",
        ],
      }),
    ).toEqual({
      dataVersion: "6.0.0.58",
      cdnVersion: "167",
      contentHash: CONTENT_HASH,
      files: { events: EVENTS_SHA },
    })
    expect(() => normalizeSekaiMasterVersionInfo({ cdnVersion: "1" })).toThrow()
    expect(resolveCharacterIconUrl(5)).toBe(
      "https://images.haruki.seiunx.com/sekai-toolbox/static_images/chara_icon/mnr.png",
    )
  })

  it("picks a character's icon, and Miku's for the unit she is shown with", () => {
    const icon = (characterId: number, unit?: string | null) =>
      resolveCharacterIconUrl(characterId, unit).split("/").at(-1)

    expect(icon(21, "light_sound")).toBe("miku_light_sound.png")
    expect(icon(21, "school_refusal")).toBe("miku_school_refusal.png")
    expect([icon(21), icon(21, null), icon(21, "piapro"), icon(21, "seventh_unit")]).toEqual(Array(4).fill("miku.png"))
    expect([icon(18, "school_refusal"), icon(26)]).toEqual(["mfy.png", "kaito.png"])
    // A character the game adds is not one of Miku's versions.
    expect(icon(27)).toBe("chr_icon_27.png")
  })

  it("builds toolbox static image URLs for deck recommend UI assets", () => {
    expect(resolveRarityTrainingIconUrl("rarity_4")).toBe(
      "https://images.haruki.seiunx.com/sekai-toolbox/static_images/card/rare_star_after_training.png",
    )
    expect(resolveRarityTrainingIconUrl("rarity_2")).toBe(
      "https://images.haruki.seiunx.com/sekai-toolbox/static_images/card/rare_star_normal.png",
    )
    expect(resolveRarityTrainingIconUrl("rarity_birthday")).toBe(
      "https://images.haruki.seiunx.com/sekai-toolbox/static_images/card/rare_birthday.png",
    )
    expect(resolveCardAttrIconUrl("cute")).toBe(
      "https://images.haruki.seiunx.com/sekai-toolbox/static_images/card/attr_cute.png",
    )
    expect(resolveMySekaiCanvasIconUrl()).toBe(
      "https://images.haruki.seiunx.com/sekai-toolbox/static_images/mysekai/icon/icon_canvas.png",
    )
  })

  it("builds game asset URLs from the selected asset endpoint", () => {
    expect(resolveSekaiCardThumbnailUrl("jp", "res005_no001", true, "china_cdn")).toBe(
      "https://sekai-assets-cn03-she01-cdn.haruki.seiunx.com/jp-assets/startapp/thumbnail/chara/res005_no001_after_training.png",
    )
    expect(resolveSekaiCardThumbnailUrl("jp", "res005_no001", false, "global")).toBe(
      "https://sekai-assets-haruki.seiunx.net/jp-assets/startapp/thumbnail/chara/res005_no001_normal.png",
    )
  })

  it("defaults game asset URLs to the China (Tencent Cloud) CDN", () => {
    expect(resolveSekaiCardThumbnailUrl("jp", "res005_no001", false)).toBe(
      "https://sekai-assets-cn03-she01-cdn.haruki.seiunx.com/jp-assets/startapp/thumbnail/chara/res005_no001_normal.png",
    )
  })

  it("serves the 3D runtime from the selected endpoint", () => {
    expect(resolvePjsk3dRuntimeBaseUrl("jp", "china_cdn")).toBe(
      "https://sekai-assets-cn03-she01-cdn.haruki.seiunx.com/pjsk-3d-output/jp/",
    )
    expect(resolvePjsk3dRuntimeBaseUrl("jp", "global")).toBe(
      "https://sekai-assets-haruki.seiunx.net/pjsk-3d-output/jp/",
    )
    expect(resolvePjsk3dRuntimeBaseUrl("cn")).toBe(
      "https://sekai-assets-cn03-she01-cdn.haruki.seiunx.com/pjsk-3d-output/cn/",
    )
  })

  it("offers only the China CDN and the global route", () => {
    expect(Object.keys(SEKAI_ASSET_ENDPOINT_ROOTS).sort()).toEqual(["china_cdn", "global"])
    expect(Object.values(SEKAI_ASSET_ENDPOINT_ROOTS)).not.toContain("https://sekai-assets.haruki.seiunx.com")
  })

  it("falls back to the global route from the China CDN only", () => {
    expect(resolveSekaiAssetFallbackRootUrl("china_cdn")).toBe("https://sekai-assets-haruki.seiunx.net")
    expect(resolveSekaiAssetFallbackRootUrl("global")).toBeNull()
    expect(resolvePjsk3dRuntimeFallbackBaseUrl("kr", "china_cdn")).toBe(
      "https://sekai-assets-haruki.seiunx.net/pjsk-3d-output/kr/",
    )
    expect(resolvePjsk3dRuntimeFallbackBaseUrl("kr", "global")).toBeNull()
  })
})
