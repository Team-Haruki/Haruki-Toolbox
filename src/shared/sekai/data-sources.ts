import type { SekaiRegion } from "@/types"
import { SEKAI_CHINA_ASSET_ROOT, SEKAI_GLOBAL_ASSET_ROOT, TOOLBOX_IMAGE_ROOT } from "@/lib/sekai-image-hosts"
import { cardRarityHasTrainedArt } from "./rules/rarity"
import { isSekaiUnit, VIRTUAL_SINGER_UNIT } from "./rules/units"
import type { SekaiAssetEndpointPreference, SekaiMasterVersionInfo } from "./types"
import { resolveUnitEmblemDataUrl } from "./unit-emblems"

export const SEKAI_MASTER_REPOS: Record<SekaiRegion, string> = {
  jp: "haruki-sekai-master",
  en: "haruki-sekai-en-master",
  tw: "haruki-sekai-tc-master",
  kr: "haruki-sekai-kr-master",
  cn: "haruki-sekai-sc-master",
}

/**
 * Master data comes from the Haruki master registry through its public CDN
 * face: `current` is the per-region manifest (revalidated on every check),
 * `blob/{sha256}` is an immutable file, `files/{name}.json` the mutable
 * fallback for files the manifest does not list.
 */
const SEKAI_REGISTRY_BASE_URL = "https://sekai-api-cdn.haruki.seiunx.com"
export const SEKAI_MUSIC_METAS_URLS: Record<SekaiRegion, string> = {
  jp: `${SEKAI_REGISTRY_BASE_URL}/v1/metas/jp/music_metas.json`,
  en: `${SEKAI_REGISTRY_BASE_URL}/v1/metas/en/music_metas.json`,
  tw: `${SEKAI_REGISTRY_BASE_URL}/v1/metas/tw/music_metas.json`,
  kr: `${SEKAI_REGISTRY_BASE_URL}/v1/metas/kr/music_metas.json`,
  cn: `${SEKAI_REGISTRY_BASE_URL}/v1/metas/cn/music_metas.json`,
}

/**
 * Game asset hosts: `china_cdn` (China, Tencent Cloud CDN; the default) and
 * `global` (overseas). Both serve the same files at the same paths, so
 * `global` doubles as the fallback when the China host fails.
 */
export const SEKAI_ASSET_ENDPOINT_ROOTS: Record<SekaiAssetEndpointPreference, string> = {
  global: SEKAI_GLOBAL_ASSET_ROOT,
  china_cdn: SEKAI_CHINA_ASSET_ROOT,
}
/** The route used when a saved or missing preference names no known route. */
export const DEFAULT_SEKAI_ASSET_ENDPOINT: SekaiAssetEndpointPreference = "china_cdn"
const TOOLBOX_STATIC_IMAGE_BASE_URL = `${TOOLBOX_IMAGE_ROOT}/sekai-toolbox`
/** Vite's base path; `import.meta.env.BASE_URL` is not defined under `bun test`. */
const APP_BASE_URL: string = import.meta.env.BASE_URL ?? "/"
const CDN_VERSION_REGIONS: readonly SekaiRegion[] = ["tw", "kr", "cn"]
const CHARACTER_ICON_NICKNAMES: Record<number, string> = {
  1: "ick",
  2: "saki",
  3: "hnm",
  4: "shiho",
  5: "mnr",
  6: "hrk",
  7: "airi",
  8: "szk",
  9: "khn",
  10: "an",
  11: "akt",
  12: "toya",
  13: "tks",
  14: "emu",
  15: "nene",
  16: "rui",
  17: "knd",
  18: "mfy",
  19: "ena",
  20: "mzk",
  21: "miku",
  22: "rin",
  23: "len",
  24: "luka",
  25: "meiko",
  26: "kaito",
}
/** Miku, the only character with an icon per unit she sings with. */
const MIKU_CHARACTER_ID = 21

export function resolveSekaiMasterRepo(region: SekaiRegion): string {
  return SEKAI_MASTER_REPOS[region]
}

export function normalizeSekaiMasterFileName(name: string): string {
  return name.trim().replace(/\.json$/i, "")
}

export function regionUsesCdnVersion(region: SekaiRegion): boolean {
  return CDN_VERSION_REGIONS.includes(region)
}

/** The registry manifest; the cache-buster defeats an edge that ignores `no-cache`. */
export function resolveSekaiMasterVersionUrl(region: SekaiRegion, now = Date.now()): string {
  const nanoseconds = Math.trunc(now * 1_000_000)
  return `${SEKAI_REGISTRY_BASE_URL}/v1/master/${region}/current?t=${nanoseconds}`
}

export function normalizeSekaiMasterVersionInfo(raw: unknown): SekaiMasterVersionInfo {
  if (!raw || typeof raw !== "object") {
    throw new Error("Invalid Sekai master version payload")
  }

  const record = raw as Record<string, unknown>
  const dataVersion = normalizeVersionValue(record.dataVersion)
  const cdnVersion = normalizeVersionValue(record.cdnVersion)
  if (!dataVersion) {
    throw new Error("Sekai master version payload is missing dataVersion")
  }

  return {
    dataVersion,
    cdnVersion: cdnVersion || null,
    contentHash: normalizeVersionValue(record.contentHash) || null,
    files: normalizeManifestFiles(record.files),
  }
}

/**
 * The version the cache is keyed by. The registry's `contentHash` covers the
 * whole file set, so it wins; the dataVersion/cdnVersion rule is kept for a
 * manifest without one.
 */
export function resolveSekaiMasterFetchVersion(
  region: SekaiRegion,
  versionInfo: SekaiMasterVersionInfo,
): string {
  if (versionInfo.contentHash) {
    return versionInfo.contentHash
  }

  if (regionUsesCdnVersion(region) && versionInfo.cdnVersion) {
    return versionInfo.cdnVersion
  }

  return versionInfo.dataVersion
}

/**
 * Whether the manifest lists `name`; `null` when the manifest carries no
 * file list at all (nothing can be concluded).
 */
export function manifestListsSekaiMasterFile(
  versionInfo: SekaiMasterVersionInfo,
  name: string,
): boolean | null {
  if (Object.keys(versionInfo.files).length === 0) {
    return null
  }

  return Object.hasOwn(versionInfo.files, normalizeSekaiMasterFileName(name))
}

export function formatSekaiMasterVersionLabel(
  region: SekaiRegion,
  dataVersion: string | null | undefined,
  cdnVersion: string | null | undefined,
): string | null {
  if (!dataVersion) {
    return null
  }

  if (regionUsesCdnVersion(region) && cdnVersion) {
    return `${dataVersion} (${cdnVersion})`
  }

  return dataVersion
}

/**
 * Immutable `blob/{sha256}` when the manifest lists the file (cacheable for
 * a year by every layer), otherwise the mutable `files/{name}.json` pointer
 * with the version as a cache key.
 */
export function resolveSekaiMasterFileUrl(
  region: SekaiRegion,
  name: string,
  versionInfo: SekaiMasterVersionInfo | string,
): string {
  const fileName = normalizeSekaiMasterFileName(name)
  if (typeof versionInfo !== "string") {
    // Own properties only: an inherited name such as `toString` must fall back, not build a blob URL.
    const sha256 = Object.hasOwn(versionInfo.files, fileName) ? versionInfo.files[fileName] : undefined
    if (sha256) {
      return `${SEKAI_REGISTRY_BASE_URL}/v1/master/${region}/blob/${sha256}`
    }
  }

  const version = typeof versionInfo === "string"
    ? versionInfo
    : resolveSekaiMasterFetchVersion(region, versionInfo)
  return `${SEKAI_REGISTRY_BASE_URL}/v1/master/${region}/files/${fileName}.json?version=${encodeURIComponent(version)}`
}

export function resolveSekaiMusicMetasUrl(region: SekaiRegion, cacheKey?: string | number): string {
  const url = SEKAI_MUSIC_METAS_URLS[region]
  if (cacheKey == null || cacheKey === "") {
    return url
  }

  return appendQueryParam(url, "v", String(cacheKey))
}

export function resolveSekaiAssetRootUrl(preference: SekaiAssetEndpointPreference): string {
  return SEKAI_ASSET_ENDPOINT_ROOTS[preference]
}

/**
 * The host to retry on when the chosen one fails (network error, timeout or
 * 5xx): `global` for the China route, none for `global` itself.
 */
export function resolveSekaiAssetFallbackRootUrl(preference: SekaiAssetEndpointPreference): string | null {
  return preference === "global" ? null : SEKAI_ASSET_ENDPOINT_ROOTS.global
}

/**
 * Song lyrics: the `playback/` set of the sekai-lyrics project, mirrored
 * under this prefix on both asset hosts (a manifest, `version.json`, and one
 * content-hashed JSON per song). `VITE_SEKAI_LYRICS_BASE_URL` replaces both
 * hosts, for development against another copy.
 */
const SEKAI_LYRICS_PREFIX = "sekai-lyrics"
const SEKAI_LYRICS_BASE_OVERRIDE = (import.meta.env?.VITE_SEKAI_LYRICS_BASE_URL ?? "").trim().replace(/\/+$/, "")

export function resolveSekaiLyricsRootUrl(preference: SekaiAssetEndpointPreference): string {
  return SEKAI_LYRICS_BASE_OVERRIDE || `${resolveSekaiAssetRootUrl(preference)}/${SEKAI_LYRICS_PREFIX}`
}

/** The lyrics root on the fallback host (see resolveSekaiAssetFallbackRootUrl), or null. */
export function resolveSekaiLyricsFallbackRootUrl(preference: SekaiAssetEndpointPreference): string | null {
  const root = SEKAI_LYRICS_BASE_OVERRIDE ? null : resolveSekaiAssetFallbackRootUrl(preference)
  return root ? `${root}/${SEKAI_LYRICS_PREFIX}` : null
}

export function resolveSekaiRegionAssetsUrl(
  region: SekaiRegion,
  preference: SekaiAssetEndpointPreference,
): string {
  return `${resolveSekaiAssetRootUrl(preference)}/${region}-assets`
}

export function resolveSekaiGameAssetUrl(
  region: SekaiRegion,
  assetPath: string,
  preference: SekaiAssetEndpointPreference = DEFAULT_SEKAI_ASSET_ENDPOINT,
): string {
  return joinUrl(resolveSekaiRegionAssetsUrl(region, preference), assetPath)
}

export function resolveSekaiCardThumbnailUrl(
  region: SekaiRegion,
  assetBundleName: string,
  trainedArt: boolean,
  preference: SekaiAssetEndpointPreference = DEFAULT_SEKAI_ASSET_ENDPOINT,
): string {
  const suffix = trainedArt ? "_after_training.png" : "_normal.png"
  return resolveSekaiGameAssetUrl(
    region,
    `startapp/thumbnail/chara/${assetBundleName.trim()}${suffix}`,
    preference,
  )
}

export function resolveSekaiHonorImageUrl(
  region: SekaiRegion,
  assetBundleName: string,
  preference: SekaiAssetEndpointPreference = DEFAULT_SEKAI_ASSET_ENDPOINT,
): string {
  return resolveSekaiGameAssetUrl(
    region,
    `startapp/honor/${assetBundleName.trim()}/degree_main.png`,
    preference,
  )
}

export function resolveToolboxStaticImageUrl(path: string): string {
  return joinUrl(TOOLBOX_STATIC_IMAGE_BASE_URL, path)
}

export function resolveRarityTrainingIconUrl(rarity: string): string {
  if (rarity === "rarity_birthday") {
    return resolveRareBirthdayImageUrl()
  }

  return resolveRareStarImageUrl(cardRarityHasTrainedArt(rarity))
}

/**
 * Browser runtime root of the Haruki 3D exporter output for one region,
 * served by both asset hosts under `/pjsk-3d-output/`.
 */
export function resolvePjsk3dRuntimeBaseUrl(
  region: SekaiRegion,
  preference: SekaiAssetEndpointPreference = DEFAULT_SEKAI_ASSET_ENDPOINT,
): string {
  return `${resolveSekaiAssetRootUrl(preference)}/pjsk-3d-output/${region}/`
}

/** The 3D runtime root on the fallback host (see resolveSekaiAssetFallbackRootUrl), or null. */
export function resolvePjsk3dRuntimeFallbackBaseUrl(
  region: SekaiRegion,
  preference: SekaiAssetEndpointPreference = DEFAULT_SEKAI_ASSET_ENDPOINT,
): string | null {
  const root = resolveSekaiAssetFallbackRootUrl(preference)
  return root ? `${root}/pjsk-3d-output/${region}/` : null
}

export function resolveCardFrameImageUrl(rarity: string): string {
  return resolveToolboxStaticImageUrl(`static_images/card/frame_${rarity}.png`)
}

export function resolveCardAttrIconUrl(attribute: string): string {
  return resolveToolboxStaticImageUrl(`static_images/card/attr_${attribute}.png`)
}

/** Round badge variant of the attribute icon (`attr_icon_{attr}.png`). */
/**
 * Bundled with the app (`public/assets/attr/`), not fetched from the image
 * host: the round attribute icons appear on nearly every page — filter chips,
 * detail badges, deck and honor views — so they are precached with the build
 * and never hit the runtime image cache or its purge-and-retry path. The
 * thumbnail-corner icon (`resolveCardAttrIconUrl`) is a different asset and
 * still comes from the host.
 */
export function resolveCardAttrRoundIconUrl(attribute: string): string {
  return `${APP_BASE_URL}assets/attr/attr_icon_${attribute}.png`
}

export function resolveCostumeThumbnailUrl(
  region: SekaiRegion,
  assetbundleName: string,
  preference: SekaiAssetEndpointPreference = DEFAULT_SEKAI_ASSET_ENDPOINT,
): string {
  return resolveSekaiGameAssetUrl(
    region,
    `startapp/thumbnail/costume/${assetbundleName.trim()}.png`,
    preference,
  )
}

export function resolveRareStarImageUrl(afterTraining: boolean): string {
  return resolveToolboxStaticImageUrl(
    `static_images/card/${afterTraining ? "rare_star_after_training" : "rare_star_normal"}.png`,
  )
}

export function resolveRareBirthdayImageUrl(): string {
  return resolveToolboxStaticImageUrl("static_images/card/rare_birthday.png")
}

export function resolveTrainRankImageUrl(rank: number): string {
  return resolveToolboxStaticImageUrl(`static_images/card/train_rank_${rank}.png`)
}

export function resolveMySekaiCanvasIconUrl(): string {
  return resolveToolboxStaticImageUrl("static_images/mysekai/icon/icon_canvas.png")
}

/**
 * The hosted PNG, unless the unit has an inline SVG emblem (see
 * `unit-emblems.ts`) — in which case it resolves to a request-free `data:`
 * URL. The emblem table is empty today, so this is the PNG for every unit;
 * it is the single point where dropping emblem SVGs in switches every
 * consumer over.
 */
export function resolveUnitLogoUrl(unit: string): string {
  return resolveUnitEmblemDataUrl(unit) ?? resolveToolboxStaticImageUrl(`static_images/icon_${unit}.png`)
}

/** `unit` picks the icon of a character's version for one unit, where there is one. */
export function resolveCharacterIconUrl(characterId: number, unit: string | null = null): string {
  const nickname = characterId === MIKU_CHARACTER_ID && isSekaiUnit(unit) && unit !== VIRTUAL_SINGER_UNIT
    ? `miku_${unit}`
    : CHARACTER_ICON_NICKNAMES[characterId] ?? `chr_icon_${characterId}`
  return resolveToolboxStaticImageUrl(`static_images/chara_icon/${nickname}.png`)
}

function normalizeManifestFiles(value: unknown): Record<string, string> {
  const files: Record<string, string> = {}
  if (!Array.isArray(value)) {
    return files
  }

  for (const entry of value) {
    if (!entry || typeof entry !== "object") {
      continue
    }
    const { name, sha256 } = entry as Record<string, unknown>
    if (typeof name !== "string" || typeof sha256 !== "string") {
      continue
    }
    const fileName = normalizeSekaiMasterFileName(name)
    const digest = sha256.trim()
    if (fileName && /^[0-9a-f]{64}$/i.test(digest)) {
      files[fileName] = digest
    }
  }

  return files
}

function normalizeVersionValue(value: unknown): string {
  if (typeof value === "string") {
    return value.trim()
  }

  if (typeof value === "number" && Number.isFinite(value)) {
    return String(value)
  }

  return ""
}

function joinUrl(base: string, path: string): string {
  let baseEnd = base.length
  while (baseEnd > 0 && base[baseEnd - 1] === "/") {
    baseEnd -= 1
  }

  let pathStart = 0
  while (pathStart < path.length && path[pathStart] === "/") {
    pathStart += 1
  }
  return `${base.slice(0, baseEnd)}/${path.slice(pathStart)}`
}

function appendQueryParam(url: string, key: string, value: string): string {
  const separator = url.includes("?") ? "&" : "?"
  return `${url}${separator}${encodeURIComponent(key)}=${encodeURIComponent(value)}`
}
