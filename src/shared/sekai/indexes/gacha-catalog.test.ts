import { describe, expect, it } from "bun:test"
import type { CatalogGacha } from "./gacha-catalog"
import {
  buildGachaBannerAliasMap,
  buildGachaBannerCandidates,
  buildGachaCeilItemIconCandidates,
  buildGachaImageCandidates,
  buildGachaLogoCandidates,
  dedupGachaPickupCardIds,
  normalizeCatalogGacha,
  normalizeCatalogGachas,
  normalizeGachaCeilItems,
  normalizeGachaTimestamp,
  resolveGachaAssetKey,
  stripGachaMarkup,
} from "./gacha-catalog"

function makeGacha(overrides: Partial<CatalogGacha> = {}): CatalogGacha {
  return {
    id: 1,
    gachaType: "normal",
    name: "Test Gacha",
    seq: 10,
    assetbundleName: "ab_gacha_1",
    startAt: Date.UTC(2023, 0, 1),
    endAt: Date.UTC(2023, 0, 10),
    gachaCeilItemId: null,
    wishSelectCount: 0,
    wishFixedSelectCount: 0,
    wishLimitedSelectCount: 0,
    rarityRates: [],
    pickups: [],
    details: [],
    behaviors: [],
    information: { summary: "", description: "" },
    ...overrides,
  }
}

describe("normalizeCatalogGacha", () => {
  it("normalizes a full record", () => {
    const gacha = normalizeCatalogGacha({
      id: 145,
      gachaType: "beginner",
      name: "Beginner Gacha",
      seq: 1000,
      assetbundleName: "ab_gacha_145",
      startAt: 1632970800000,
      endAt: 1711767599000,
      gachaCeilItemId: 12,
      wishSelectCount: 1,
      wishFixedSelectCount: 2,
      wishLimitedSelectCount: 3,
      gachaCardRarityRates: [
        { cardRarityType: "rarity_2", lotteryType: "normal", rate: 88.5 },
      ],
      gachaDetails: [{ id: 1, gachaId: 145, cardId: 2, weight: 1, isWish: false }],
      gachaBehaviors: [
        {
          id: 404,
          gachaBehaviorType: "over_rarity_3_once",
          costResourceType: "paid_jewel",
          costResourceQuantity: 3000,
          spinCount: 10,
          executeLimit: 1,
          gachaSpinnableType: "any",
        },
      ],
      gachaPickups: [{ gachaId: 145, cardId: 4 }],
      gachaInformation: { gachaId: 145, summary: "sum", description: "desc" },
    })

    expect(gacha).not.toBeNull()
    expect(gacha?.id).toBe(145)
    expect(gacha?.gachaType).toBe("beginner")
    expect(gacha?.gachaCeilItemId).toBe(12)
    expect(gacha?.rarityRates).toEqual([
      { cardRarityType: "rarity_2", lotteryType: "normal", rate: 88.5 },
    ])
    expect(gacha?.details).toEqual([{ cardId: 2, weight: 1, isWish: false }])
    expect(gacha?.behaviors[0]?.gachaBehaviorType).toBe("over_rarity_3_once")
    expect(gacha?.behaviors[0]?.gachaSpinnableType).toBe("any")
    expect(gacha?.pickups).toEqual([{ cardId: 4, gachaPickupType: null }])
    expect(gacha?.information).toEqual({ summary: "sum", description: "desc" })
  })

  it("tolerates KR minimal-field shapes and missing sections", () => {
    const gacha = normalizeCatalogGacha({
      id: 7,
      gachaType: "mystery_future_type",
      name: "Minimal",
      gachaCardRarityRates: [
        { cardRarityType: "RARITY_3", lotteryType: "normal", rate: 8.5 },
        { cardRarityType: "", rate: 1 },
        { rate: "not-a-number" },
      ],
      gachaPickups: [{ gachaId: 7, cardId: 42 }, { gachaId: 7 }],
      gachaBehaviors: [{ gachaBehaviorType: "normal" }, { spinCount: 10 }],
    })

    expect(gacha).not.toBeNull()
    expect(gacha?.gachaType).toBe("mystery_future_type")
    expect(gacha?.startAt).toBeNull()
    expect(gacha?.rarityRates).toEqual([
      { cardRarityType: "rarity_3", lotteryType: "normal", rate: 8.5 },
    ])
    expect(gacha?.pickups).toEqual([{ cardId: 42, gachaPickupType: null }])
    expect(gacha?.behaviors).toEqual([
      {
        id: null,
        gachaBehaviorType: "normal",
        costResourceType: null,
        costResourceQuantity: null,
        spinCount: null,
        executeLimit: null,
        gachaSpinnableType: null,
      },
    ])
    expect(gacha?.information).toEqual({ summary: "", description: "" })
  })

  it("drops invalid records", () => {
    expect(normalizeCatalogGacha(null)).toBeNull()
    expect(normalizeCatalogGacha({ name: "no id" })).toBeNull()
    expect(normalizeCatalogGachas([null, { id: 1 }, "junk"])).toHaveLength(1)
  })
})

describe("normalizeGachaTimestamp", () => {
  it("keeps millisecond timestamps and upgrades second-based values", () => {
    expect(normalizeGachaTimestamp(1632970800000)).toBe(1632970800000)
    expect(normalizeGachaTimestamp(1632970800)).toBe(1632970800000)
    expect(normalizeGachaTimestamp(null)).toBeNull()
    expect(normalizeGachaTimestamp(-5)).toBeNull()
  })
})

describe("normalizeGachaCeilItems", () => {
  it("maps items by id", () => {
    const map = normalizeGachaCeilItems([
      { id: 1, name: "Sticker", assetbundleName: "ceil_item", gachaId: 4 },
      { name: "no id" },
    ])
    expect(map.size).toBe(1)
    expect(map.get(1)).toEqual({ id: 1, name: "Sticker", assetbundleName: "ceil_item", gachaId: 4, convertStartAt: null })
  })
})

describe("dedupGachaPickupCardIds", () => {
  it("dedups by cardId preserving order", () => {
    expect(dedupGachaPickupCardIds([
      { cardId: 5, gachaPickupType: null },
      { cardId: 3, gachaPickupType: null },
      { cardId: 5, gachaPickupType: "normal" },
    ])).toEqual([5, 3])
  })
})

describe("stripGachaMarkup", () => {
  it("removes HTML-ish tags and trims", () => {
    expect(stripGachaMarkup("<color=#ff0000>Hot!</color>\nLine two "))
      .toBe("Hot!\nLine two")
    expect(stripGachaMarkup("plain text")).toBe("plain text")
    expect(stripGachaMarkup("keep <unfinished")).toBe("keep <unfinished")
  })
})

describe("asset candidates", () => {
  const gacha = makeGacha({ id: 145, seq: 1000, assetbundleName: "ab_gacha_145" })

  it("builds the bundle logo as the only logo candidate", () => {
    expect(buildGachaLogoCandidates(gacha, "kr", "china_cdn")).toEqual([
      "https://sekai-assets-cn03-she01-cdn.haruki.seiunx.com/kr-assets/ondemand/gacha/ab_gacha_145/logo/logo.png",
    ])
  })

  it("falls back to the id-derived bundle without an assetbundleName", () => {
    expect(buildGachaLogoCandidates(makeGacha({ id: 9, seq: null, assetbundleName: "" }), "jp")).toEqual([
      "https://sekai-assets-cn03-she01-cdn.haruki.seiunx.com/jp-assets/ondemand/gacha/ab_gacha_9/logo/logo.png",
    ])
  })

  it("never requests startapp gacha/logo paths, which exist in no region", () => {
    const urls = buildGachaImageCandidates(gacha, "cn", "china_cdn", 60)
    expect(urls.some((url) => /\/startapp\/(gacha|logo)\//.test(url))).toBe(false)
    expect(urls.some((url) => url.includes("/startapp/home/banner/ab_gacha_"))).toBe(false)
  })

  it("builds banner candidates", () => {
    const urls = buildGachaBannerCandidates(gacha, "kr")
    expect(urls).toEqual([
      "https://sekai-assets-cn03-she01-cdn.haruki.seiunx.com/kr-assets/startapp/home/banner/banner_gacha145/banner_gacha145.png",
      "https://sekai-assets-cn03-she01-cdn.haruki.seiunx.com/kr-assets/ondemand/gacha/ab_gacha_145/screen/texture/bg_gacha145.png",
    ])
  })

  it("keys banner art by the shared bundle, not the gacha id", () => {
    // cn step-up pools 10021-10023 ship on ab_gacha_10020.
    expect(buildGachaBannerCandidates({ id: 10021, assetbundleName: "ab_gacha_10020" }, "cn")).toEqual([
      "https://sekai-assets-cn03-she01-cdn.haruki.seiunx.com/cn-assets/startapp/home/banner/banner_gacha10021/banner_gacha10021.png",
      "https://sekai-assets-cn03-she01-cdn.haruki.seiunx.com/cn-assets/ondemand/gacha/ab_gacha_10020/screen/texture/bg_gacha10020.png",
      "https://sekai-assets-cn03-she01-cdn.haruki.seiunx.com/cn-assets/startapp/home/banner/banner_gacha10020/banner_gacha10020.png",
    ])
  })

  it("keeps the separator for named cn bundles", () => {
    expect(buildGachaBannerCandidates({ id: 30014, assetbundleName: "ab_gacha_cn_fz3" }, "cn")).toEqual([
      "https://sekai-assets-cn03-she01-cdn.haruki.seiunx.com/cn-assets/startapp/home/banner/banner_gacha30014/banner_gacha30014.png",
      "https://sekai-assets-cn03-she01-cdn.haruki.seiunx.com/cn-assets/ondemand/gacha/ab_gacha_cn_fz3/screen/texture/bg_gacha_cn_fz3.png",
      "https://sekai-assets-cn03-she01-cdn.haruki.seiunx.com/cn-assets/startapp/home/banner/banner_gacha_cn_fz3/banner_gacha_cn_fz3.png",
    ])
  })

  it("only builds the id-keyed home banner without an assetbundleName", () => {
    expect(buildGachaBannerCandidates({ id: 60, assetbundleName: "" }, "jp")).toEqual([
      "https://sekai-assets-cn03-she01-cdn.haruki.seiunx.com/jp-assets/startapp/home/banner/banner_gacha60/banner_gacha60.png",
    ])
  })

  it("builds ceil item icon candidates", () => {
    const urls = buildGachaCeilItemIconCandidates("ceil_item", "kr")
    expect(urls).toEqual([
      "https://sekai-assets-cn03-she01-cdn.haruki.seiunx.com/kr-assets/startapp/thumbnail/gacha_item/ceil_item.png",
      "https://sekai-assets-cn03-she01-cdn.haruki.seiunx.com/kr-assets/startapp/thumbnail/material/ceil_item.png",
      "https://sekai-assets-cn03-she01-cdn.haruki.seiunx.com/kr-assets/startapp/thumbnail/common_material/ceil_item.png",
    ])
    expect(buildGachaCeilItemIconCandidates("  ", "kr")).toEqual([])
  })
})

describe("resolveGachaAssetKey", () => {
  it("drops the separator for numeric bundles and keeps it for named ones", () => {
    expect(resolveGachaAssetKey("ab_gacha_145")).toBe("gacha145")
    expect(resolveGachaAssetKey("ab_gacha_cn_fz3")).toBe("gacha_cn_fz3")
    expect(resolveGachaAssetKey("something_else")).toBeNull()
    expect(resolveGachaAssetKey("")).toBeNull()
  })
})

describe("buildGachaBannerAliasMap", () => {
  it("aliases reruns to the closest earlier gacha with the base name", () => {
    const aliases = buildGachaBannerAliasMap([
      { id: 767, name: "[草薙宁宁]HAPPY BIRTHDAY 2024招募" },
      { id: 768, name: "[复刻][草薙宁宁]HAPPY BIRTHDAY 2024招募" },
      { id: 770, name: "[回响][草薙宁宁]HAPPY BIRTHDAY 2024招募" },
      { id: 60, name: "天翔けるハッピーひな祭り☆ガチャ" },
      { id: 61, name: "[1回限定]天翔けるハッピーひな祭り☆ガチャ" },
    ])

    expect(aliases.get(768)).toBe(767)
    expect(aliases.get(770)).toBe(767)
    expect(aliases.get(61)).toBe(60)
    expect(aliases.has(767)).toBe(false)
    expect(aliases.has(60)).toBe(false)
  })

  it("does not alias different characters' pools to each other", () => {
    const aliases = buildGachaBannerAliasMap([
      { id: 134, name: "[桐谷遥]HAPPY BIRTHDAYガチャ" },
      { id: 141, name: "[望月穂波]HAPPY BIRTHDAYガチャ" },
    ])

    expect(aliases.size).toBe(0)
  })
})

describe("buildGachaImageCandidates", () => {
  it("leads with the own banner, then the alias banner, then logos", () => {
    const urls = buildGachaImageCandidates(
      { id: 61, seq: null, assetbundleName: "ab_gacha_61" },
      "jp",
      "china_cdn",
      60,
    )

    const bannerIndex = urls.findIndex((url) => url.includes("banner_gacha61"))
    const aliasIndex = urls.findIndex((url) => url.includes("banner_gacha60"))
    const logoIndex = urls.findIndex((url) => url.includes("logo"))
    expect(bannerIndex).toBe(0)
    expect(aliasIndex).toBeGreaterThan(bannerIndex)
    expect(logoIndex).toBeGreaterThan(aliasIndex)
  })

  it("omits alias candidates without an alias", () => {
    const urls = buildGachaImageCandidates({ id: 61, seq: null, assetbundleName: "ab_gacha_61" }, "jp")
    expect(urls.some((url) => url.includes("banner_gacha60"))).toBe(false)
  })
})
