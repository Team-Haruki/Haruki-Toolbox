import type { SekaiRegion } from "@/types"
import type { SekaiAssetEndpointPreference } from "@/shared/sekai/types"
import { resolveSekaiGameAssetUrl } from "@/shared/sekai/data-sources"
import {
  normalizeCatalogNumber,
  normalizeCatalogRecords,
  normalizeCatalogString,
} from "@/shared/sekai/catalog"

export type CatalogGachaRarityRate = {
  cardRarityType: string
  lotteryType: string
  rate: number
}

export type CatalogGachaDetail = {
  cardId: number
  weight: number
  /** Eligible for the wish (dream pick) selection of wish-enabled gachas. */
  isWish: boolean
}

export type CatalogGachaPickup = {
  cardId: number
  gachaPickupType: string | null
}

export type CatalogGachaBehavior = {
  id: number | null
  gachaBehaviorType: string
  costResourceType: string | null
  costResourceQuantity: number | null
  spinCount: number | null
  executeLimit: number | null
  gachaSpinnableType: string | null
}

export type CatalogGachaInformation = {
  summary: string
  description: string
}

export type CatalogGacha = {
  id: number
  gachaType: string
  name: string
  seq: number | null
  assetbundleName: string
  startAt: number | null
  endAt: number | null
  gachaCeilItemId: number | null
  wishSelectCount: number
  wishFixedSelectCount: number
  wishLimitedSelectCount: number
  rarityRates: CatalogGachaRarityRate[]
  pickups: CatalogGachaPickup[]
  details: CatalogGachaDetail[]
  behaviors: CatalogGachaBehavior[]
  information: CatalogGachaInformation
}

export type CatalogGachaCeilItem = {
  id: number
  name: string
  assetbundleName: string
  gachaId: number | null
  /** When leftover stickers convert into the generic sticker (jp/en). */
  convertStartAt: number | null
}

export function normalizeCatalogGacha(value: unknown): CatalogGacha | null {
  if (value == null || typeof value !== "object") {
    return null
  }

  const record = value as Record<string, unknown>
  const id = normalizeCatalogNumber(record.id)
  if (!id || id <= 0) {
    return null
  }

  return {
    id,
    gachaType: normalizeCatalogString(record.gachaType),
    name: normalizeCatalogString(record.name) || `#${id}`,
    seq: normalizeCatalogNumber(record.seq),
    assetbundleName: normalizeCatalogString(record.assetbundleName),
    startAt: normalizeGachaTimestamp(record.startAt),
    endAt: normalizeGachaTimestamp(record.endAt),
    gachaCeilItemId: normalizeCatalogNumber(record.gachaCeilItemId),
    wishSelectCount: normalizeCatalogNumber(record.wishSelectCount) ?? 0,
    wishFixedSelectCount: normalizeCatalogNumber(record.wishFixedSelectCount) ?? 0,
    wishLimitedSelectCount: normalizeCatalogNumber(record.wishLimitedSelectCount) ?? 0,
    rarityRates: normalizeGachaRarityRates(record.gachaCardRarityRates),
    pickups: normalizeGachaPickups(record.gachaPickups),
    details: normalizeGachaDetails(record.gachaDetails),
    behaviors: normalizeGachaBehaviors(record.gachaBehaviors),
    information: normalizeGachaInformation(record.gachaInformation),
  }
}

export function normalizeCatalogGachas(value: unknown): CatalogGacha[] {
  return normalizeCatalogRecords(value)
    .map((record) => normalizeCatalogGacha(record))
    .filter((gacha): gacha is CatalogGacha => gacha != null)
}

/** Master data timestamps are epoch milliseconds; tolerate second-based values. */
export function normalizeGachaTimestamp(value: unknown): number | null {
  const parsed = normalizeCatalogNumber(value)
  if (parsed == null || parsed <= 0) {
    return null
  }

  return parsed < 10_000_000_000 ? parsed * 1000 : parsed
}

/** KR dumps may only carry `{cardRarityType, lotteryType, rate}` per row. */
export function normalizeGachaRarityRates(value: unknown): CatalogGachaRarityRate[] {
  return normalizeCatalogRecords(value)
    .map((record): CatalogGachaRarityRate | null => {
      const cardRarityType = normalizeCatalogString(record.cardRarityType).toLowerCase()
      const rate = normalizeCatalogNumber(record.rate)
      if (!cardRarityType || rate == null) {
        return null
      }

      return {
        cardRarityType,
        lotteryType: normalizeCatalogString(record.lotteryType) || "normal",
        rate,
      }
    })
    .filter((row): row is CatalogGachaRarityRate => row != null)
}

/** KR dumps may only carry `{gachaId, cardId}` per pickup entry. */
export function normalizeGachaPickups(value: unknown): CatalogGachaPickup[] {
  return normalizeCatalogRecords(value)
    .map((record): CatalogGachaPickup | null => {
      const cardId = normalizeCatalogNumber(record.cardId)
      if (!cardId) {
        return null
      }

      return {
        cardId,
        gachaPickupType: normalizeCatalogString(record.gachaPickupType) || null,
      }
    })
    .filter((pickup): pickup is CatalogGachaPickup => pickup != null)
}

export function normalizeGachaDetails(value: unknown): CatalogGachaDetail[] {
  return normalizeCatalogRecords(value)
    .map((record): CatalogGachaDetail | null => {
      const cardId = normalizeCatalogNumber(record.cardId)
      if (!cardId) {
        return null
      }

      return {
        cardId,
        weight: normalizeCatalogNumber(record.weight) ?? 1,
        isWish: record.isWish === true,
      }
    })
    .filter((detail): detail is CatalogGachaDetail => detail != null)
}

export function normalizeGachaBehaviors(value: unknown): CatalogGachaBehavior[] {
  return normalizeCatalogRecords(value)
    .map((record): CatalogGachaBehavior | null => {
      const gachaBehaviorType = normalizeCatalogString(record.gachaBehaviorType)
      if (!gachaBehaviorType) {
        return null
      }

      return {
        id: normalizeCatalogNumber(record.id),
        gachaBehaviorType,
        costResourceType: normalizeCatalogString(record.costResourceType) || null,
        costResourceQuantity: normalizeCatalogNumber(record.costResourceQuantity),
        spinCount: normalizeCatalogNumber(record.spinCount),
        executeLimit: normalizeCatalogNumber(record.executeLimit),
        gachaSpinnableType: normalizeCatalogString(record.gachaSpinnableType) || null,
      }
    })
    .filter((behavior): behavior is CatalogGachaBehavior => behavior != null)
}

export function normalizeGachaInformation(value: unknown): CatalogGachaInformation {
  if (value == null || typeof value !== "object") {
    return { summary: "", description: "" }
  }

  const record = value as Record<string, unknown>
  return {
    summary: normalizeCatalogString(record.summary),
    description: normalizeCatalogString(record.description),
  }
}

export function normalizeGachaCeilItems(value: unknown): Map<number, CatalogGachaCeilItem> {
  const map = new Map<number, CatalogGachaCeilItem>()
  for (const record of normalizeCatalogRecords(value)) {
    const id = normalizeCatalogNumber(record.id)
    if (!id) {
      continue
    }

    map.set(id, {
      id,
      name: normalizeCatalogString(record.name),
      assetbundleName: normalizeCatalogString(record.assetbundleName),
      gachaId: normalizeCatalogNumber(record.gachaId),
      convertStartAt: normalizeGachaTimestamp(record.convertStartAt),
    })
  }

  return map
}

/** Dedup pickup card ids by first occurrence, preserving order. */
export function dedupGachaPickupCardIds(pickups: readonly CatalogGachaPickup[]): number[] {
  const seen = new Set<number>()
  const result: number[] = []
  for (const pickup of pickups) {
    if (!seen.has(pickup.cardId)) {
      seen.add(pickup.cardId)
      result.push(pickup.cardId)
    }
  }

  return result
}

// ---------------------------------------------------------------------------
// Text helpers
// ---------------------------------------------------------------------------

/** Strips HTML-ish markup; the result is rendered as plain text (never v-html). */
export function stripGachaMarkup(text: string): string {
  let cursor = 0
  let result = ""
  while (cursor < text.length) {
    const opening = text.indexOf("<", cursor)
    if (opening < 0) {
      result += text.slice(cursor)
      break
    }

    const closing = text.indexOf(">", opening + 1)
    if (closing < 0) {
      result += text.slice(cursor)
      break
    }

    result += text.slice(cursor, opening)
    cursor = closing + 1
  }
  return result.trim()
}

// ---------------------------------------------------------------------------
// Asset URL candidates (probed client-side with an onerror fallback chain)
// ---------------------------------------------------------------------------
//
// Probing every candidate of every gacha in all five regions' asset buckets
// shows exactly three image paths ever exist:
//
//   startapp/home/banner/banner_{key}/banner_{key}.png   (home banner)
//   ondemand/gacha/{assetbundleName}/screen/texture/bg_{key}.png
//   ondemand/gacha/{assetbundleName}/logo/logo.png
//
// `startapp/gacha/…`, `startapp/logo/…` and `startapp/home/banner/{ab}/…`
// never resolve anywhere, so they are not requested: each would be a
// guaranteed 404 in front of the next real candidate.

/**
 * Texture key the client derives from a gacha bundle name: numeric bundles
 * drop the separator (`ab_gacha_145` → `gacha145`), named ones keep it
 * (`ab_gacha_cn_fz3` → `gacha_cn_fz3`). `null` for any other shape.
 */
export function resolveGachaAssetKey(assetbundleName: string): string | null {
  const suffix = /^ab_gacha_(.+)$/.exec(assetbundleName.trim())?.[1]
  if (!suffix) {
    return null
  }
  return /^\d+$/.test(suffix) ? `gacha${suffix}` : `gacha_${suffix}`
}

export function buildGachaLogoCandidates(
  gacha: Pick<CatalogGacha, "id" | "seq" | "assetbundleName">,
  region: SekaiRegion,
  preference: SekaiAssetEndpointPreference = "china_cdn",
): string[] {
  const assetbundleName = gacha.assetbundleName.trim() || `ab_gacha_${gacha.id}`
  return [resolveSekaiGameAssetUrl(region, `ondemand/gacha/${assetbundleName}/logo/logo.png`, preference)]
}

/**
 * Banner-like art, own id first. Gachas that share another gacha's bundle
 * (step-up pools such as cn 10021–10023 on `ab_gacha_10020`) and named cn
 * bundles (`ab_gacha_cn_fz3`) ship their banner and background under the
 * bundle's key, not their own id. Callers pass an empty `assetbundleName`
 * to get only the id-keyed home banner (used for rerun aliases).
 */
export function buildGachaBannerCandidates(
  gacha: Pick<CatalogGacha, "id" | "assetbundleName">,
  region: SekaiRegion,
  preference: SekaiAssetEndpointPreference = "china_cdn",
): string[] {
  const homeBanner = (key: string) => `startapp/home/banner/banner_${key}/banner_${key}.png`
  const paths = [homeBanner(`gacha${gacha.id}`)]
  const assetbundleName = gacha.assetbundleName.trim()
  if (assetbundleName) {
    const key = resolveGachaAssetKey(assetbundleName) ?? `gacha${gacha.id}`
    paths.push(`ondemand/gacha/${assetbundleName}/screen/texture/bg_${key}.png`)
    paths.push(homeBanner(key))
  }

  return dedupAssetPaths(paths).map((path) => resolveSekaiGameAssetUrl(region, path, preference))
}

/**
 * Rerun gachas ([復刻]/[复刻]/[回响]/[1回限定]…) ship no banner of their own;
 * their name is another gacha's full name with extra bracketed prefixes.
 * Maps such gachas to the original whose banner they can reuse. When several
 * gachas share the base name, the closest earlier id wins (the original
 * always precedes its reruns).
 */
export function buildGachaBannerAliasMap(
  gachas: readonly Pick<CatalogGacha, "id" | "name">[],
): Map<number, number> {
  const idsByName = new Map<string, number[]>()
  for (const gacha of gachas) {
    const name = gacha.name.trim()
    const ids = idsByName.get(name) ?? []
    ids.push(gacha.id)
    idsByName.set(name, ids)
  }

  const aliases = new Map<number, number>()
  for (const gacha of gachas) {
    let rest = gacha.name.trim()
    for (let depth = 0; depth < 3; depth++) {
      const stripped = rest.replace(/^\s*[[［][^\]］]*[\]］]\s*/u, "")
      if (stripped === rest || stripped === "") {
        break
      }
      rest = stripped

      const ids = (idsByName.get(rest) ?? []).filter((id) => id !== gacha.id)
      if (ids.length > 0) {
        const earlier = ids.filter((id) => id < gacha.id)
        aliases.set(gacha.id, earlier.length > 0 ? Math.max(...earlier) : Math.min(...ids))
        break
      }
    }
  }

  return aliases
}

/**
 * Combined display-image candidates, most-likely-first: probing the asset CDN
 * shows the home banner (`banner_gacha{id}`) is the asset that most often
 * exists, so it leads and the bundle logo serves as the fallback. Reruns get
 * the aliased original's banner right after their own. Some gachas (very old
 * or not yet mirrored) have no assets at all.
 */
export function buildGachaImageCandidates(
  gacha: Pick<CatalogGacha, "id" | "seq" | "assetbundleName">,
  region: SekaiRegion,
  preference: SekaiAssetEndpointPreference = "china_cdn",
  aliasGachaId?: number | null,
): string[] {
  const aliasBanners = aliasGachaId != null && aliasGachaId !== gacha.id
    ? buildGachaBannerCandidates({ id: aliasGachaId, assetbundleName: "" }, region, preference)
    : []

  return dedupAssetPaths([
    ...buildGachaBannerCandidates(gacha, region, preference),
    ...aliasBanners,
    ...buildGachaLogoCandidates(gacha, region, preference),
  ])
}

export function buildGachaCeilItemIconCandidates(
  assetbundleName: string,
  region: SekaiRegion,
  preference: SekaiAssetEndpointPreference = "china_cdn",
): string[] {
  const name = assetbundleName.trim()
  if (!name) {
    return []
  }

  return [
    `startapp/thumbnail/gacha_item/${name}.png`,
    `startapp/thumbnail/material/${name}.png`,
    `startapp/thumbnail/common_material/${name}.png`,
  ].map((path) => resolveSekaiGameAssetUrl(region, path, preference))
}

function dedupAssetPaths(paths: readonly string[]): string[] {
  return [...new Set(paths)]
}

const YEAR_MS = 365 * 24 * 60 * 60 * 1000

/**
 * For how many years, as a fraction, the gachas of something released at `since`
 * have added up with its reruns; null on a server whose data only has the latest gachas.
 * Pages keep a place for the gachas they still load, and this says how big.
 */
export function countGachaYears(region: SekaiRegion, since: number | null, nowMs: number): number | null {
  if (region === "tw" || region === "kr" || region === "cn") {
    return null
  }
  return since == null ? 0 : Math.max(0, (nowMs - since) / YEAR_MS)
}
