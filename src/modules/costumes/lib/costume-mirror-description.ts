import { isRecord } from "@/lib/record-utils"
import type { HarukiOriginalAssetBundleElement } from "../vendor/haruki-3d-engine/haruki-3d-engine-costume-shop.js"

/** What the Toolbox itself reads from a mirror's `current.json`: the smaller files it has beside the plain ones. */
export type MirrorDescription = {
  /** The master version its files are from. */
  version: string | undefined
  /** Where the characters' rows are in columns (`<id>.json`); null: only as plain rows. */
  compactMasterUrl: string | null
  /** Where the bundles' smaller copies are (`packedBundleUrl`); null: only the plain bundles. */
  packedBundlesUrl: string | null
}

const text = (value: unknown) => (typeof value === "string" && value !== "" ? value : undefined)

/** A directory of the mirror (`master/compact/`); any other address is not followed. */
function directoryUrl(base: string, value: unknown): string | null {
  const directory = text(value)
  const url = directory?.endsWith("/") && URL.canParse(directory, base) ? new URL(directory, base).href : null
  return url?.startsWith(base) ? url : null
}

export function describeMirror(base: string, current: unknown): MirrorDescription {
  const { compactMaster, packedBundles, dataVersion, assetVersion }: Record<string, unknown> = isRecord(current) ? current : {}
  return {
    version: text(dataVersion) ?? text(assetVersion),
    compactMasterUrl: directoryUrl(base, compactMaster),
    packedBundlesUrl: directoryUrl(base, packedBundles),
  }
}

/**
 * The copy of a bundle with its blocks unpacked and the whole file in Brotli, which the browser undoes: about half the
 * download, and nothing left to unpack for the engine. Named by the bundle's catalog row; a new bundle has none yet.
 */
export function packedBundleUrl(
  { packedBundlesUrl }: MirrorDescription,
  { bundleName, crc, fileSize }: Pick<HarukiOriginalAssetBundleElement, "bundleName" | "crc" | "fileSize">,
): string | null {
  return packedBundlesUrl == null
    ? null
    : `${packedBundlesUrl}${bundleName.split("/").map(encodeURIComponent).join("/")}-${crc >>> 0}-${fileSize}.bundle.br`
}
