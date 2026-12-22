import type {
  HarukiCostumeShopContent,
  HarukiOriginalAssetBundleElement,
  HarukiOriginalBytesSource,
} from "../vendor/haruki-3d-engine/haruki-3d-engine-costume-shop.js"
import { fetchMirrorFile, type FetchMirrorFile } from "./costume-mirror-files"

type Listener = () => void

/**
 * The bundle downloads of one content, in request order, so a load's progress counts only the requests made after it
 * started: a download still running from an earlier load does not advance it when it finishes.
 */
export class BundleLoadTracker {
  private readonly requests: { bytes: number; done: boolean }[] = []
  private readonly listeners = new Set<Listener>()

  /** Where a load starts: its requests are the ones made from now on. */
  mark(): number {
    return this.requests.length
  }

  /** The downloads requested since `mark`. */
  progressSince(mark: number): CostumeLoadProgress {
    let requested = 0
    let done = 0
    let bytesRequested = 0
    let bytesDone = 0
    for (const request of this.requests.slice(mark)) {
      requested += 1
      bytesRequested += request.bytes
      if (request.done) {
        done += 1
        bytesDone += request.bytes
      }
    }
    let fraction: number | null = null
    if (bytesRequested > 0) {
      fraction = bytesDone / bytesRequested
    } else if (requested > 0) {
      fraction = done / requested
    }
    return { requested, done, bytesRequested, bytesDone, fraction }
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  /** A download starts. -> its id, for `finish`. */
  begin(bytes: number): number {
    this.requests.push({ bytes, done: false })
    this.notify()
    return this.requests.length - 1
  }

  finish(id: number) {
    const request = this.requests[id]
    if (request && !request.done) {
      request.done = true
      this.notify()
    }
  }

  private notify() {
    for (const listener of this.listeners) {
      listener()
    }
  }
}

function isLocation(source: HarukiOriginalBytesSource): source is string | URL {
  return typeof source === "string" || source instanceof URL
}

const UNITY_FS = new TextEncoder().encode("UnityFS")

/** A bundle's smaller copy; null when it is not there or what came is no bundle (its encoding was not undone). */
async function readPacked(url: string, signal: AbortSignal, fetchBundle?: FetchMirrorFile): Promise<ArrayBuffer | null> {
  try {
    const file = await fetchMirrorFile(url, signal, fetchBundle)
    const start = new Uint8Array(file, 0, Math.min(file.byteLength, UNITY_FS.length))
    return start.length === UNITY_FS.length && start.every((byte, index) => byte === UNITY_FS[index]) ? file : null
  } catch (error) {
    if (signal.aborted) {
      throw error
    }
    return null
  }
}

/**
 * The content with every bundle it names by URL fetched here (the kernel accepts the bytes as well), so the tracker
 * sees each download start and end. Bundles given as bytes pass through uncounted. `packedUrl`: where a bundle's
 * smaller copy would be; the plain bundle is read when there is none.
 */
export function trackBundleLoads(
  content: HarukiCostumeShopContent,
  tracker: BundleLoadTracker,
  packedUrl: (bundle: HarukiOriginalAssetBundleElement) => string | null = () => null,
  fetchBundle?: FetchMirrorFile,
): HarukiCostumeShopContent {
  return {
    ...content,
    async provideBundle(bundle: HarukiOriginalAssetBundleElement, context) {
      const source = await content.provideBundle(bundle, context)
      if (!isLocation(source)) {
        return source
      }
      const bytes = Math.max(0, bundle.fileSize || 0)
      const request = tracker.begin(bytes)
      const packed = packedUrl(bundle)
      try {
        return (packed == null ? null : await readPacked(packed, context.signal, fetchBundle))
          ?? await fetchMirrorFile(String(source), context.signal, fetchBundle)
      } finally {
        tracker.finish(request)
      }
    },
  }
}

/** One load's downloads. */
export type CostumeLoadProgress = {
  requested: number
  done: number
  /** Catalog sizes (`fileSize`) of the requested / finished bundles. */
  bytesRequested: number
  bytesDone: number
  /** 0..1, by bytes when the catalog gives sizes, else by bundles; null before the first bundle is asked for. */
  fraction: number | null
}

/** Megabytes with one decimal, for the progress text. */
export function formatMegabytes(bytes: number): string {
  return (bytes / (1024 * 1024)).toFixed(1)
}
