/**
 * What may go into the runtime cache of the build output under `/assets/`.
 * Shared by the Service Worker (`src/sw.ts`), which fills the cache, and the
 * page, which warms and repairs it; this file must stay free of DOM- or
 * worker-only APIs.
 */
export const APP_ASSET_CACHE = "app-assets-v1"

/** Vite's `name-hash.ext`. What is copied from `public/assets/` keeps its name across builds and does not match. */
const HASHED_ASSET_PATH = /^\/assets\/.+-[\w-]{8}\.[a-z0-9]+$/i

export function isHashedAssetPath(pathname: string): boolean {
  return HASHED_ASSET_PATH.test(pathname)
}

/**
 * Whether an answer is the file that was asked for. A host that does not have
 * a chunk (a deploy still on its way to that server, a removed build) answers
 * with index.html and status 200, and a firewall with its challenge page.
 */
export function isAssetResponse(pathname: string, response: Pick<Response, "ok" | "headers">): boolean {
  if (!response.ok) {
    return false
  }
  const type = response.headers.get("content-type") ?? ""
  if (/\.m?js$/i.test(pathname)) {
    return /(?:java|ecma)script/i.test(type)
  }
  if (/\.css$/i.test(pathname)) {
    return /^text\/css\b/i.test(type)
  }
  return !/^text\/html\b/i.test(type)
}

/** Drops cached entries that are not the file they stand for, such as a page stored by an older worker. */
export async function deleteBadAssetEntries(storage: Pick<CacheStorage, "open">): Promise<number> {
  const cache = await storage.open(APP_ASSET_CACHE)
  let deleted = 0
  await Promise.all((await cache.keys()).map(async (request) => {
    const response = await cache.match(request)
    if (response && !isAssetResponse(new URL(request.url).pathname, response) && await cache.delete(request)) {
      deleted += 1
    }
  }))
  return deleted
}
