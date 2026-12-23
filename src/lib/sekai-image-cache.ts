import { SEKAI_CHINA_ASSET_ROOT, SEKAI_GLOBAL_ASSET_ROOT, TOOLBOX_IMAGE_ROOT, imageCrossOrigin } from "./sekai-image-hosts"

/**
 * Which cross-origin images the Service Worker caches CacheFirst in
 * `sekai-image-assets-v2` (`src/sw.ts`). Shared with the worker build, so this
 * file must stay free of DOM- or worker-only APIs.
 *
 * Cached: game-asset and toolbox CDN images (jackets, card art, icons, story
 * thumbnails), which are content-addressed and immutable. Latency probes stay
 * on the network (caching them would make endpoint re-tests measure cache
 * reads).
 *
 * Not cached: the story player's files. A scenario loads a dozen Live2D
 * textures of about 2 MB each plus its backgrounds in one burst; routed through
 * the worker, some of those responses stalled after their headers and the
 * episode never left its loading screen, while it played normally with the
 * worker bypassed. They are fetched once per episode and the HTTP cache keeps
 * them, so the worker gains nothing there.
 */
const IMAGE_ROOTS = [SEKAI_GLOBAL_ASSET_ROOT, SEKAI_CHINA_ASSET_ROOT, TOOLBOX_IMAGE_ROOT]
const IMAGE_PATH = /^(?!\/asset-probe\.png(?:\?|$)).*\.(?:png|jpe?g|webp|avif)(?:\?.*)?$/i

/** Live2D models and scenario backgrounds of any region tree, and the story player's own files. */
const STORY_PLAYER_ASSET = /^https:\/\/[^/]+\/(?:webp\/)?[a-z]+-assets\/(?:(?:startapp|ondemand)\/(?:live2d|scenario)\/|story-player\/)/i

export function isCachedSekaiImage(url: string): boolean {
  const root = IMAGE_ROOTS.find((candidate) => url.startsWith(`${candidate}/`))
  return root !== undefined && IMAGE_PATH.test(url.slice(root.length)) && !STORY_PLAYER_ASSET.test(url)
}

/**
 * Whether the worker has to ask for an image itself instead of passing the
 * request on: an older page that is still open, or an SVG `<image>` in a
 * browser that ignores its `crossorigin`, asks no-cors and with the login
 * cookie.
 */
export function needsAnonymousRequest(url: string, requestMode: string): boolean {
  return requestMode === "no-cors" && imageCrossOrigin(url) !== undefined
}

/**
 * Whether an answer may be stored. An error is kept out wherever the answer
 * can be read; from a host without cross-origin access every answer is
 * opaque (status 0), errors too, and image-recovery.ts purges the bad ones.
 */
export function canStoreImage(url: string, status: number): boolean {
  return status === 200 || (status === 0 && imageCrossOrigin(url) === undefined)
}

/** The address an image is stored under: a retry's answer is the image itself, unless it may be an error. */
export function imageCacheKey(url: string): string {
  return imageCrossOrigin(url) === undefined
    ? url
    : url.replace(/([?&])(?:_retry|hrk_image_retry)=[^&]*(&|$)/, (_, before: string, after: string) => after && before)
}

/**
 * Whether a cached image may answer this request. What a no-cors request put
 * in the cache is opaque: fine for another one, but a browser rejects it as
 * the answer to a cors request (`<img crossorigin>`, the image viewer's
 * `fetch`). Such a request goes to the network, or to the HTTP cache behind
 * it, and its readable answer replaces the entry.
 */
export function canServeCachedImage(requestMode: string, cachedResponseType: string): boolean {
  return requestMode === "no-cors" || cachedResponseType !== "opaque"
}
