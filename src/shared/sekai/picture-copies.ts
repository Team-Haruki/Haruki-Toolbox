import { SEKAI_CHINA_ASSET_ROOT, SEKAI_GLOBAL_ASSET_ROOT } from "@/lib/sekai-image-hosts"

// Both asset hosts carry a lossy WebP copy of the game's pictures under
// `webp/`, a tenth to a third of the PNG's size: `<host>/jp-assets/<path>.png`
// has `<host>/webp/jp-assets/<path>.webp`. The site shows the copy, and the
// PNG where a copy is missing or fails; saving and exporting use the PNG.

const ROOTS = [SEKAI_GLOBAL_ASSET_ROOT, SEKAI_CHINA_ASSET_ROOT]
/** Costume thumbnails have a WebP beside the PNG instead; the chart's notes have none. */
const PICTURE = /^\/([a-z]+-assets\/(?:startapp|ondemand)\/(?!thumbnail\/costume\/|live\/).+)\.png$/
const COPY = /^\/webp\/([a-z]+-assets\/.+)\.webp$/

function mapPath(url: string | null | undefined, pattern: RegExp, build: (path: string) => string): string | null {
  const root = url && ROOTS.find((candidate) => url.startsWith(`${candidate}/`))
  const path = root && pattern.exec(url.slice(root.length))?.[1]
  return path ? `${root}/${build(path)}` : null
}

/** The WebP copy of a game picture, or null for an address without one. */
export function pictureCopyUrl(url: string | null | undefined): string | null {
  return mapPath(url, PICTURE, (path) => `webp/${path}.webp`)
}

/** The PNG a WebP copy was made from, or null when `url` is not a copy. */
export function pictureOriginalUrl(url: string | null | undefined): string | null {
  return mapPath(url, COPY, (path) => `${path}.png`)
}

/** What to show for a game picture first: its copy, or the address itself. */
export function shownPictureUrl(url: string): string {
  return pictureCopyUrl(url) ?? url
}

/** Candidate addresses with each one's copy in front of it. */
export function withPictureCopies(urls: readonly string[]): string[] {
  return urls.flatMap((url) => [pictureCopyUrl(url) ?? [], url].flat())
}
