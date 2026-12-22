import type { SekaiRegion } from "@/types"
import { resolveSekaiAssetRootUrl } from "@/shared/sekai/data-sources"
import type { SekaiAssetEndpointPreference } from "@/shared/sekai/types"
import type { Haruki3DKernel, HarukiCostumeShopContent } from "../vendor/haruki-3d-engine/haruki-3d-engine-costume-shop.js"
import { BundleLoadTracker, trackBundleLoads } from "./costume-load-progress"
import { fetchMirrorFile, mirrorRoutes, onMirrorRoutes, readMirrorFile } from "./costume-mirror-files"

/** A different root of the raw-bundle mirror (a staging or local copy); unset, the asset CDN's `/raw-bundles`. */
const CONTENT_ROOT_OVERRIDE: string | undefined = import.meta.env?.VITE_HARUKI_COSTUME3D_CONTENT_ROOT

/**
 * The 3D costume kernel reads the game's own content: the AssetBundleInfo, original bundles and master rows, from the
 * raw-bundle mirror on the asset CDN: `<root>/<region>/android/` with `current.json`, `catalogs/`, `bundles/` and one
 * character's master rows at `master/characters/<id>.json`.
 */
export function resolveCostumeContentBaseUrl(
  preference: SekaiAssetEndpointPreference,
  region: SekaiRegion,
  rootOverride: string | undefined = CONTENT_ROOT_OVERRIDE,
): string {
  const root = rootOverride?.trim() ? rootOverride.trim().replace(/\/+$/, "") : `${resolveSekaiAssetRootUrl(preference)}/raw-bundles`
  return `${root}/${region}/android/`
}

/** The engine bundle (~0.6 MB, plus shader tables loaded per material) is loaded on demand. */
export function loadCostumeEngine() {
  return import("../vendor/haruki-3d-engine/haruki-3d-engine-costume-shop.js")
}

export type CostumeEngine = Awaited<ReturnType<typeof loadCostumeEngine>>

/**
 * What the engine keeps besides the models on screen, well under its own defaults: iPhones end a page that takes too
 * much memory. Everything dropped is read again from the browser's cache.
 */
const CONTENT_CACHE = { bundleBytes: 96 * 1024 * 1024, partBytes: 64 * 1024 * 1024 }

/** How long a content nobody uses stays, for a quick return to the page. */
export const IDLE_CONTENT_MS = 60_000

/**
 * Opens the mirror on the first route whose `current.json` can be read, and stays there: the catalog, the bundles and
 * the master rows are asked for on that route. A file the China mirror fails to give comes from `global`, one by one.
 */
async function openMirror(engine: CostumeEngine, baseUrl: string, tracker: BundleLoadTracker): Promise<HarukiCostumeShopContent> {
  const mirror = await onMirrorRoutes(baseUrl, (base) =>
    engine.createMirrorContent(base, {
      masterLayout: "characters",
      fetch: async (url) => new Response(await (url === `${base}current.json` ? readMirrorFile(url) : fetchMirrorFile(url))),
    }))
  const catalog = mirror.assetBundleInfo
  return {
    ...trackBundleLoads(mirror, tracker),
    assetBundleInfo: typeof catalog === "string" ? ({ signal }) => fetchMirrorFile(catalog, signal) : catalog,
    cache: CONTENT_CACHE,
  }
}

export type OpenedContent = { engine: CostumeEngine; content: HarukiCostumeShopContent }

type ContentEntry = {
  readonly tracker: BundleLoadTracker
  users: number
  opened: Promise<OpenedContent> | null
  renewals: number
  idleTimer: ReturnType<typeof setTimeout> | null
}

const entries = new Map<string, ContentEntry>()

/** Ends an entry's content: the engine's worker, catalog, opened bundles and parts. */
function closeEntry(entry: ContentEntry) {
  const { opened } = entry
  entry.opened = null
  opened?.then(({ engine, content }) => engine.releaseCostumeShopContent(content), () => {})
}

function dropEntry(baseUrl: string, entry: ContentEntry) {
  if (entry.idleTimer != null) {
    clearTimeout(entry.idleTimer)
  }
  if (entries.get(baseUrl) === entry) {
    entries.delete(baseUrl)
  }
  closeEntry(entry)
}

/** A user's hold on the content of a content root; what was read for it stays while anyone holds it. */
export type CostumeContentLease = {
  readonly baseUrl: string
  /** The bundle downloads (the viewer's loading bar). */
  readonly tracker: BundleLoadTracker
  /** The content, opened by the first caller and shared by all; a failed opening is tried again by the next call. */
  open(): Promise<OpenedContent>
  /** Reads something from the content, once more when it was renewed meanwhile. */
  read<T>(work: (opened: OpenedContent) => Promise<T>): Promise<T>
  /** Starts over after an error: the next `open` reads the mirror's current version. */
  renew(): void
  release(): void
}

/**
 * One content per content root: the viewer's kernel and the part lists share its worker, so the AssetBundleInfo is
 * read once. It ends a minute after its last user left, or at once when another region's content is in use.
 */
export function acquireCostumeContent(baseUrl: string, idleMs = IDLE_CONTENT_MS): CostumeContentLease {
  const entry: ContentEntry = entries.get(baseUrl)
    ?? { tracker: new BundleLoadTracker(), users: 0, opened: null, renewals: 0, idleTimer: null }
  entries.set(baseUrl, entry)
  entry.users += 1
  if (entry.idleTimer != null) {
    clearTimeout(entry.idleTimer)
    entry.idleTimer = null
  }
  for (const [otherUrl, other] of entries) {
    if (other.users === 0) {
      dropEntry(otherUrl, other)
    }
  }

  let held = true
  function open() {
    if (!held) {
      return Promise.reject(new Error("the 3D content was released"))
    }
    if (!entry.opened) {
      const opened = loadCostumeEngine().then(async (engine) => ({ engine, content: await openMirror(engine, baseUrl, entry.tracker) }))
      entry.opened = opened
      opened.catch(() => {
        if (entry.opened === opened) {
          entry.opened = null
        }
      })
    }
    return entry.opened
  }
  return {
    baseUrl,
    tracker: entry.tracker,
    open,
    async read(work) {
      const { renewals } = entry
      try {
        return await work(await open())
      } catch (error) {
        if (!held || entry.renewals === renewals) {
          throw error
        }
        return work(await open())
      }
    },
    renew() {
      entry.renewals += 1
      closeEntry(entry)
    },
    release() {
      if (!held) {
        return
      }
      held = false
      entry.users -= 1
      if (entry.users > 0) {
        return
      }
      if ([...entries.values()].some((other) => other.users > 0)) {
        dropEntry(baseUrl, entry)
      } else {
        entry.idleTimer = setTimeout(() => dropEntry(baseUrl, entry), idleMs)
      }
    },
  }
}

/** Shows the game's backdrop, from the fallback route when the first one fails. Rejects with the plain frame showing. */
export async function showArchiveBackdrop(kernel: Haruki3DKernel, content: HarukiCostumeShopContent, baseUrl: string): Promise<void> {
  let failure: unknown = null
  for (const base of mirrorRoutes(baseUrl)) {
    content.archiveBackgroundBaseUrl = base
    try {
      await kernel.setBackground("archive")
      return
    } catch (error) {
      failure = error
    }
  }
  throw failure
}
