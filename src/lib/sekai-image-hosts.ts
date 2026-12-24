/**
 * The hosts that serve game files and pictures. Shared with the Service
 * Worker build, so this file must stay free of DOM- or worker-only APIs.
 */
export const SEKAI_GLOBAL_ASSET_ROOT = "https://sekai-assets-haruki.seiunx.net"
export const SEKAI_CHINA_ASSET_ROOT = "https://sekai-assets-cn03-she01-cdn.haruki.seiunx.com"
/** Only pages of versions before 9.56.0 that are still open ask for pictures here. */
export const TOOLBOX_IMAGE_ROOT = "https://images.haruki.seiunx.com"

/** These answer every request with `Access-Control-Allow-Origin: *`; the image host sends no such header yet. */
const CROSS_ORIGIN_ROOTS = [SEKAI_GLOBAL_ASSET_ROOT, SEKAI_CHINA_ASSET_ROOT]

/**
 * The `crossorigin` of an element that loads `url`. "anonymous" leaves the
 * login cookie out, which the browser otherwise sends to every host under
 * haruki.seiunx.com, and makes the answer readable, so that the Service
 * Worker can tell a picture from an error page.
 */
export function imageCrossOrigin(url: string | null | undefined): "anonymous" | undefined {
  return url && CROSS_ORIGIN_ROOTS.some((root) => url.startsWith(`${root}/`)) ? "anonymous" : undefined
}
