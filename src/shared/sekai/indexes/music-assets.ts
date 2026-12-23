import type { SekaiRegion } from "@/types"
import type { SekaiAssetEndpointPreference } from "@/shared/sekai/types"
import { resolveSekaiGameAssetUrl } from "@/shared/sekai/data-sources"

/**
 * Jacket asset path pattern, verified against the asset CDN:
 * `startapp/music/jacket/{assetbundleName}/{assetbundleName}.png`
 * e.g. https://sekai-assets-cn03-she01-cdn.haruki.seiunx.com/kr-assets/startapp/music/jacket/jacket_s_001/jacket_s_001.png
 */
export function buildMusicJacketAssetPath(assetbundleName: string): string | null {
  const name = typeof assetbundleName === "string" ? assetbundleName.trim() : ""
  if (!name) {
    return null
  }

  return `startapp/music/jacket/${name}/${name}.png`
}

export function resolveMusicJacketUrl(
  region: SekaiRegion,
  assetbundleName: string,
  preference: SekaiAssetEndpointPreference = "china_cdn",
): string | null {
  const assetPath = buildMusicJacketAssetPath(assetbundleName)
  if (!assetPath) {
    return null
  }

  return resolveSekaiGameAssetUrl(region, assetPath, preference)
}

const JACKET_FILE = /\/music\/jacket\/([^/]+)\/\1\.png$/

/**
 * The addresses of a jacket shown small, in the order to try them: the game's
 * own 256 px copy, a seventh of the size, then the 740 px jacket itself.
 */
export function smallMusicJacketUrls(jacketUrl: string | null): string[] {
  if (!jacketUrl) {
    return []
  }

  const small = jacketUrl.replace(JACKET_FILE, "/thumbnail/music_jacket/$1.png")
  return small === jacketUrl ? [jacketUrl] : [small, jacketUrl]
}

/**
 * Full-length vocal audio path, verified against the asset CDN:
 * `ondemand/music/long/{vocalAssetbundleName}/{vocalAssetbundleName}.mp3`
 * (the CDN answers range requests, so the URL streams directly in <audio>).
 */
export function buildMusicLongAudioAssetPath(vocalAssetbundleName: string): string | null {
  const name = typeof vocalAssetbundleName === "string" ? vocalAssetbundleName.trim() : ""
  if (!name) {
    return null
  }

  return `ondemand/music/long/${name}/${name}.mp3`
}

export function resolveMusicLongAudioUrl(
  region: SekaiRegion,
  vocalAssetbundleName: string,
  preference: SekaiAssetEndpointPreference = "china_cdn",
): string | null {
  const assetPath = buildMusicLongAudioAssetPath(vocalAssetbundleName)
  if (!assetPath) {
    return null
  }

  return resolveSekaiGameAssetUrl(region, assetPath, preference)
}
