import type { SekaiRegion } from "@/types"
import { isRecord } from "@/lib/record-utils"
import { TranslatedError } from "@/lib/translated-error"
import { translate } from "@/shared/i18n"
import { resolveSekaiAssetRootUrl } from "@/shared/sekai/data-sources"
import type { SekaiAssetEndpointPreference } from "@/shared/sekai/types"
import type { Haruki3DKernel, HarukiCostumeShopContent } from "../vendor/haruki-3d-engine/haruki-3d-engine-costume-shop.js"
import { BundleLoadTracker, trackBundleLoads } from "./costume-load-progress"
import { restoreCharacterMaster } from "./costume-master"
import { describeMirror, packedBundleUrl, type MirrorDescription } from "./costume-mirror-description"
import {
  configuredContentRoot,
  fetchMirrorFile,
  mirrorRoutes,
  onMirrorRoutes,
  readMirrorFile,
  type FetchMirrorFile,
} from "./costume-mirror-files"

/**
 * The 3D costume kernel reads the game's own content: the AssetBundleInfo, original bundles and master rows, from the
 * raw-bundle mirror on the asset CDN: `<root>/<region>/android/` with `current.json`, `catalogs/`, `bundles/` and one
 * character's master rows, in columns where `current.json` says so and at `master/characters/<id>.json` for the rest.
 */
export function resolveCostumeContentBaseUrl(preference: SekaiAssetEndpointPreference, region: SekaiRegion): string {
  const root = configuredContentRoot() ?? `${resolveSekaiAssetRootUrl(preference)}/raw-bundles`
  return `${root}/${region}/android/`
}

/** The engine bundle (~0.4 MB compressed, plus shader tables loaded per material) is loaded on demand. */
export function loadCostumeEngine() {
  return import("../vendor/haruki-3d-engine/haruki-3d-engine-costume-shop.js").catch((error: unknown) => {
    throw explainEngineError(error)
  })
}

/** Chrome before 115 does not compile the engine's WebAssembly on the page's thread: trying again cannot help. */
export function explainEngineError(error: unknown): unknown {
  return error instanceof RangeError && error.message.includes("disallowed on the main thread")
    ? new TranslatedError(translate("costumes.viewer.browserTooOld"), { cause: error })
    : error
}

export type CostumeEngine = Awaited<ReturnType<typeof loadCostumeEngine>>

/**
 * What the engine keeps besides the models on screen, well under its own defaults: iPhones end a page that takes too
 * much memory. Everything dropped is read again from the browser's cache.
 */
const CONTENT_CACHE = { bundleBytes: 96 * 1024 * 1024, partBytes: 64 * 1024 * 1024 }

/** How long a content nobody uses stays, for a quick return to the page. */
export const IDLE_CONTENT_MS = 60_000

/** Past the browser's copy of a file, unless the server says it is still the current one. */
const revalidated: FetchMirrorFile = (url, init) => fetch(url, { ...init, cache: "no-cache" })

/**
 * Starts on a file that is needed for certain: the first one to ask for it takes that download, and its signal ends it;
 * later ones read the file again.
 */
function readAhead(read: (url: string, signal?: AbortSignal) => Promise<ArrayBuffer>, ahead: string) {
  const controller = new AbortController()
  let started: Promise<ArrayBuffer> | null = read(ahead, controller.signal)
  started.catch(() => {})
  return (url: string, signal?: AbortSignal) => {
    const taken = url === ahead ? started : null
    if (!taken) {
      return read(url, signal)
    }
    started = null
    const abort = () => controller.abort(signal?.reason)
    if (signal?.aborted) {
      abort()
    }
    signal?.addEventListener("abort", abort, { once: true })
    return taken
  }
}

/** A character's rows from the mirror's smaller files; null when it has none or they cannot be used. */
async function readCompactMaster({ compactMasterUrl, version }: MirrorDescription, characterId: number) {
  if (compactMasterUrl == null) {
    return null
  }
  try {
    const file = await fetchMirrorFile(`${compactMasterUrl}${characterId}.json`)
    return restoreCharacterMaster(await new Response(file).json(), version)
  } catch {
    // The plain file has the same rows; when it fails too, its error is the one to report.
    return null
  }
}

/**
 * Opens the mirror on the first route whose `current.json` can be read, and stays there: the catalog, the bundles and
 * the master rows are asked for on that route. A file the China mirror fails to give comes from `global`, one by one.
 */
async function openMirror(
  engineLoad: Promise<CostumeEngine>,
  baseUrl: string,
  tracker: BundleLoadTracker,
  readCurrent?: FetchMirrorFile,
): Promise<HarukiCostumeShopContent> {
  // Asked for while the engine's code is still downloading.
  const currentFile = readAhead((url: string) => readMirrorFile(url, undefined, readCurrent), `${mirrorRoutes(baseUrl)[0]}current.json`)
  const engine = await engineLoad
  const { mirror, description } = await onMirrorRoutes(baseUrl, async (base) => {
    let current: unknown = null
    const content = await engine.createMirrorContent(base, {
      masterLayout: "characters",
      fetch: async (url) => {
        if (url !== `${base}current.json`) {
          return new Response(await fetchMirrorFile(url))
        }
        const response = new Response(await currentFile(url))
        current = await response.clone().json().catch(() => null)
        // The page reads the smaller copies itself (progress, second route): the engine only hears of the plain ones.
        return isRecord(current)
          ? new Response(JSON.stringify({ ...current, packedBundles: undefined, packedFiles: undefined }))
          : response
      },
    })
    return { mirror: content, description: describeMirror(base, current) }
  })
  const catalog = mirror.assetBundleInfo
  const catalogFile = typeof catalog === "string" ? readAhead(fetchMirrorFile, catalog) : null
  return {
    ...trackBundleLoads(mirror, tracker, (bundle) => packedBundleUrl(description, bundle)),
    provideMasterData: async (characterId) =>
      await readCompactMaster(description, characterId) ?? mirror.provideMasterData(characterId),
    assetBundleInfo: typeof catalog === "string" && catalogFile ? ({ signal }) => catalogFile(catalog, signal) : catalog,
    cache: CONTENT_CACHE,
  }
}

export type OpenedContent = { engine: CostumeEngine; content: HarukiCostumeShopContent }

type ContentEntry = {
  readonly tracker: BundleLoadTracker
  readonly users: Set<CostumeContentLease>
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
  /** Set while this user loads or shows a model: nobody else's `renew` takes the content away meanwhile. */
  active: boolean
  /** Whether the content was renewed since this user opened it. */
  readonly outdated: boolean
  /** The content, opened by the first caller and shared by all; a failed opening is tried again by the next call. */
  open(): Promise<OpenedContent>
  /** Reads something from the content, once more when it was renewed meanwhile. */
  read<T>(work: (opened: OpenedContent) => Promise<T>): Promise<T>
  /**
   * Starts over after an error: the next `open` reads the mirror's current version. Does nothing when the content this
   * user opened is gone already (several users failed on it, one retry renews it once) or another one is active on it.
   */
  renew(): void
  release(): void
}

/**
 * One content per content root: the viewer's kernel and the part lists share its worker, so the AssetBundleInfo is
 * read once. It ends a minute after its last user left, or at once when another region's content is in use.
 */
export function acquireCostumeContent(baseUrl: string, idleMs = IDLE_CONTENT_MS): CostumeContentLease {
  const entry: ContentEntry = entries.get(baseUrl)
    ?? { tracker: new BundleLoadTracker(), users: new Set(), opened: null, renewals: 0, idleTimer: null }
  entries.set(baseUrl, entry)
  if (entry.idleTimer != null) {
    clearTimeout(entry.idleTimer)
    entry.idleTimer = null
  }
  for (const [otherUrl, other] of entries) {
    if (other !== entry && other.users.size === 0) {
      dropEntry(otherUrl, other)
    }
  }

  let held = true
  /** The entry's `renewals` when this user last opened the content. */
  let openedAt: number | null = null
  async function open(): Promise<OpenedContent> {
    if (!held) {
      throw new Error("the 3D content was released")
    }
    openedAt = entry.renewals
    if (!entry.opened) {
      const readCurrent = entry.renewals > 0 ? revalidated : undefined
      const engine = loadCostumeEngine()
      const opened = openMirror(engine, baseUrl, entry.tracker, readCurrent)
        .then(async (content) => ({ engine: await engine, content }))
      entry.opened = opened
      opened.catch(() => {
        if (entry.opened === opened) {
          entry.opened = null
        }
      })
    }
    const { opened } = entry
    const result = await opened
    // Renewed while it was opening: that one is gone.
    return entry.opened === opened ? result : open()
  }
  const lease: CostumeContentLease = {
    baseUrl,
    tracker: entry.tracker,
    active: false,
    get outdated() {
      return openedAt != null && openedAt !== entry.renewals
    },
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
      if (!held || openedAt !== entry.renewals || [...entry.users].some((user) => user !== lease && user.active)) {
        return
      }
      entry.renewals += 1
      closeEntry(entry)
    },
    release() {
      if (!held) {
        return
      }
      held = false
      entry.users.delete(lease)
      if (entry.users.size > 0) {
        return
      }
      if ([...entries.values()].some((other) => other.users.size > 0)) {
        dropEntry(baseUrl, entry)
      } else {
        entry.idleTimer = setTimeout(() => dropEntry(baseUrl, entry), idleMs)
      }
    },
  }
  entry.users.add(lease)
  return lease
}

/**
 * Shows the game's backdrop, from the fallback route when the first one fails. Rejects with the plain frame showing.
 * `wanted`: whether it still is, asked before the fallback (the frame was switched to plain, the kernel closed).
 */
export async function showArchiveBackdrop(
  kernel: Haruki3DKernel,
  content: HarukiCostumeShopContent,
  baseUrl: string,
  wanted: () => boolean,
): Promise<void> {
  let failure: unknown = null
  for (const base of mirrorRoutes(baseUrl)) {
    content.archiveBackgroundBaseUrl = base
    try {
      await kernel.setBackground("archive")
      return
    } catch (error) {
      if (!wanted()) {
        return
      }
      failure = error
    }
  }
  throw failure
}
