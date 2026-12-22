// Built by vite-plugin-pwa (strategies: 'injectManifest') into dist/sw.js.
// The file name is part of the contract: every registration ever made by this
// app, including the pre-9.9 ones still open in old tabs, points at /sw.js.
import { CacheableResponsePlugin } from "workbox-cacheable-response"
import { ExpirationPlugin } from "workbox-expiration"
import { cleanupOutdatedCaches, matchPrecache, precacheAndRoute } from "workbox-precaching"
import { NavigationRoute, registerRoute } from "workbox-routing"
import { CacheFirst, StaleWhileRevalidate } from "workbox-strategies"
import type { PrecacheEntry } from "workbox-precaching"
import {
  APP_UPDATE_MESSAGE_ACK,
  APP_UPDATE_MESSAGE_HELLO,
  APP_UPDATE_MESSAGE_PROBE,
  APP_UPDATE_MESSAGE_SKIP_WAITING,
  readAppUpdateMessage,
  type AppUpdateClientBuild,
} from "@/lib/app-update-protocol"
import { APP_ASSET_CACHE, isAssetResponse, isHashedAssetPath } from "@/lib/app-asset-cache"
import {
  canServeCachedImage,
  canStoreImage,
  imageCacheKey,
  isCachedSekaiImage,
  needsAnonymousRequest,
} from "@/lib/sekai-image-cache"

declare const self: ServiceWorkerGlobalScope & {
  __WB_MANIFEST: Array<PrecacheEntry | string>
}

/** Longest a navigation waits for the network before the precached shell. */
const NAVIGATION_NETWORK_TIMEOUT_MS = 3000
/** How long a window gets to answer the post-activation probe. */
const LEGACY_PROBE_TIMEOUT_MS = 10_000
/** Client ids of windows that run the update protocol (see app-update-protocol.ts). */
const CLIENT_REGISTRY_CACHE = "app-update-clients-v1"
const CLIENT_REGISTRY_PREFIX = "/__app-update/clients/"

// --- Lifecycle -------------------------------------------------------------
//
// A new worker activates as soon as it is installed and takes over every open
// tab. Up to 9.8.x the worker waited for the reader to accept an in-app
// prompt, and since it also served index.html cache-first from its precache,
// neither a reload nor days of use moved a tab off the old build. What the
// open pages do about the takeover is decided page-side (src/pwa.ts), so
// unsaved input is never thrown away just because a deployment happened.

self.addEventListener("install", () => {
  void self.skipWaiting()
})

self.addEventListener("activate", (event) => {
  const claimed = self.clients.claim()
  event.waitUntil(claimed)
  // Deliberately outside waitUntil: fetches are held while the worker is
  // still activating, and the probe waits several seconds for answers.
  void claimed.then(rescueLegacyClients).catch(() => undefined)
})

// --- Navigations: network first --------------------------------------------
//
// The shell is fetched with `cache: 'no-cache'` (a cheap conditional request)
// so every load of an online tab gets the deployed index.html and therefore
// the deployed chunks. The precached copy only answers when the network is
// down or slower than NAVIGATION_NETWORK_TIMEOUT_MS. Registered before the
// precache route, which would otherwise answer "/" from the precache.

function timeout(ms: number) {
  return new Promise<null>((resolve) => {
    setTimeout(() => resolve(null), ms)
  })
}

async function fetchShell(): Promise<Response | null> {
  try {
    const response = await fetch(new Request(new URL("/", self.location.origin).href, {
      cache: "no-cache",
      credentials: "same-origin",
    }))
    const contentType = response.headers.get("content-type") ?? ""
    if (!response.ok || !contentType.includes("text/html")) {
      return null
    }
    if (!response.redirected) {
      return response
    }
    // A redirected response cannot answer a navigation request.
    return new Response(await response.blob(), {
      status: response.status,
      statusText: response.statusText,
      headers: response.headers,
    })
  } catch {
    return null
  }
}

registerRoute(new NavigationRoute(async ({ request }) => {
  const network = await Promise.race([fetchShell(), timeout(NAVIGATION_NETWORK_TIMEOUT_MS)])
  if (network) {
    return network
  }

  const cached = await matchPrecache("index.html")
  return cached ?? fetch(request)
}, {
  // The Afdian callback carries an authorization code: the browser fetches it
  // itself, so that the headers the host sets for that path apply.
  denylist: [/^\/api\//, /^\/user\/afdian\/callback\b/],
}))

// --- Precache: the offline shell and root icons -----------------------------

precacheAndRoute(self.__WB_MANIFEST)
cleanupOutdatedCaches()

// --- Runtime caches ---------------------------------------------------------

// The build output under /assets/ is content-hashed, so a URL never changes
// meaning: cache-first, never revalidated. Workbox installs precache entries
// one at a time, so these are cached on first use instead (in parallel, by the
// page's normal loading) rather than precached.
//
// That makes a wrong answer last: the index.html a host sends for a chunk it
// does not have must neither be stored nor, from an older worker's cache, used.
function pathOf(request: Request) {
  return new URL(request.url).pathname
}

registerRoute(
  ({ url, sameOrigin }) => sameOrigin && isHashedAssetPath(url.pathname),
  new CacheFirst({
    cacheName: APP_ASSET_CACHE,
    plugins: [
      {
        cachedResponseWillBeUsed: async ({ request, cachedResponse }) => (
          cachedResponse && isAssetResponse(pathOf(request), cachedResponse) ? cachedResponse : null
        ),
        // The browser's own cache may hold the wrong answer too: ask once more past it.
        fetchDidSucceed: async ({ request, response }) => (
          isAssetResponse(pathOf(request), response)
            ? response
            : fetch(new Request(request, { cache: "reload" })).catch(() => response)
        ),
        cacheWillUpdate: async ({ request, response }) => (
          isAssetResponse(pathOf(request), response) ? response : null
        ),
      },
      new CacheableResponsePlugin({ statuses: [200] }),
      new ExpirationPlugin({ maxEntries: 600, maxAgeSeconds: 60 * 60 * 24 * 60, purgeOnQuotaError: true }),
    ],
  }),
)

// public/ files keep stable URLs across builds (those under /assets/ as well:
// the icon, the attribute icons), so they have to revalidate instead of
// pinning forever.
registerRoute(
  ({ url, sameOrigin }) => sameOrigin && /^\/(?:assets|rank-border|basis)\//.test(url.pathname),
  new StaleWhileRevalidate({
    cacheName: "app-static-v1",
    plugins: [
      {
        cacheWillUpdate: async ({ request, response }) => (
          isAssetResponse(pathOf(request), response) ? response : null
        ),
      },
      new CacheableResponsePlugin({ statuses: [200] }),
      new ExpirationPlugin({ maxEntries: 300, maxAgeSeconds: 60 * 60 * 24 * 30, purgeOnQuotaError: true }),
    ],
  }),
)

// Sekai game-asset and toolbox static images (music jackets, card art, icons);
// see isCachedSekaiImage for what is left out (latency probes, story player files).
//
// Whatever the page asked for, the asset hosts are asked without the login
// cookie and only a picture is stored. The image host does not allow
// cross-origin reads yet: its answers are opaque, a CDN/WAF error looks like a
// picture, and the image error handlers purge such an entry and retry
// (shared/sekai/image-recovery.ts). CacheFirst rather than revalidating per
// use, which would run into the WAF's burst limit again.
// The v2 name abandons caches poisoned before that recovery existed; pwa.ts
// deletes the old cache.
registerRoute(
  ({ url }) => isCachedSekaiImage(url.href),
  new CacheFirst({
    cacheName: "sekai-image-assets-v2",
    plugins: [
      {
        requestWillFetch: async ({ request }) => needsAnonymousRequest(request.url, request.mode)
          ? new Request(request, { mode: "cors", credentials: "omit" })
          : request,
        cachedResponseWillBeUsed: async ({ request, cachedResponse }) => (
          cachedResponse && canServeCachedImage(request.mode, cachedResponse.type) ? cachedResponse : null
        ),
        cacheKeyWillBeUsed: async ({ request, mode }) => mode === "write" ? imageCacheKey(request.url) : request,
        cacheWillUpdate: async ({ request, response }) => canStoreImage(request.url, response.status) ? response : null,
      },
      new ExpirationPlugin({ maxEntries: 4000, maxAgeSeconds: 60 * 60 * 24 * 30, purgeOnQuotaError: true }),
    ],
  }),
)

// --- Update protocol ----------------------------------------------------------

function registryKey(clientId: string) {
  return new URL(`${CLIENT_REGISTRY_PREFIX}${encodeURIComponent(clientId)}`, self.location.origin).href
}

async function rememberClient(clientId: string, build: AppUpdateClientBuild) {
  const cache = await caches.open(CLIENT_REGISTRY_CACHE)
  await cache.put(registryKey(clientId), new Response(JSON.stringify({ ...build, at: Date.now() }), {
    headers: { "content-type": "application/json" },
  }))
}

/** Ids of open windows known to run the update protocol; forgets closed ones. */
async function readKnownClients(openIds: ReadonlySet<string>) {
  const cache = await caches.open(CLIENT_REGISTRY_CACHE)
  const known = new Set<string>()
  for (const request of await cache.keys()) {
    const path = new URL(request.url).pathname
    const id = decodeURIComponent(path.slice(CLIENT_REGISTRY_PREFIX.length))
    if (openIds.has(id)) {
      known.add(id)
    } else {
      await cache.delete(request)
    }
  }
  return known
}

let pendingProbe: Set<string> | null = null

function clientIdOf(source: ExtendableMessageEvent["source"]) {
  return source && "id" in source && typeof source.id === "string" ? source.id : null
}

self.addEventListener("message", (event) => {
  const message = readAppUpdateMessage(event.data)
  if (!message) {
    return
  }

  if (message.type === APP_UPDATE_MESSAGE_SKIP_WAITING) {
    event.waitUntil(self.skipWaiting())
    return
  }

  const clientId = clientIdOf(event.source)
  if (!clientId) {
    return
  }

  if (message.type === APP_UPDATE_MESSAGE_HELLO || message.type === APP_UPDATE_MESSAGE_ACK) {
    pendingProbe?.delete(clientId)
    event.waitUntil(rememberClient(clientId, message.build).catch(() => undefined))
  }
})

/**
 * Reloads the windows that run a build from before the update protocol
 * (anything up to 9.8.x). Their page code only moves to a new worker after an
 * in-app prompt is accepted, and some tabs stayed on months-old builds that
 * request retired hosts. Windows known to speak the protocol (they announced
 * themselves, even if they are frozen in the background now) or that answer
 * the probe in time are left to their own, input-preserving update logic.
 */
async function rescueLegacyClients() {
  const windows = await self.clients.matchAll({ type: "window" })
  if (windows.length === 0) {
    return
  }

  const known = await readKnownClients(new Set(windows.map((client) => client.id)))
  const candidates = windows.filter((client) => !known.has(client.id))
  if (candidates.length === 0) {
    return
  }

  pendingProbe = new Set(candidates.map((client) => client.id))
  for (const client of candidates) {
    client.postMessage({ type: APP_UPDATE_MESSAGE_PROBE })
  }

  await timeout(LEGACY_PROBE_TIMEOUT_MS)
  const unanswered = pendingProbe
  pendingProbe = null

  // Re-list: a legacy page usually reloads itself when the new worker takes
  // control, and the window it became has a new id.
  for (const client of await self.clients.matchAll({ type: "window" })) {
    if (!unanswered.has(client.id)) {
      continue
    }
    try {
      await client.navigate(client.url)
    } catch {
      // Not navigable (another origin's frame, already gone, or a browser
      // without WindowClient.navigate); it updates on its next load.
    }
  }
}
