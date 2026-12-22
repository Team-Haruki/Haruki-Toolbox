import { isAssetHostDown, markAssetHostDown, resolveAssetHostTwinUrl } from "@/shared/sekai/asset-image-fallback"

/** The fetch the mirror's files are read with. */
export type FetchMirrorFile = (input: string, init?: RequestInit) => Promise<Response>

/** A file of the raw-bundle mirror that could not be read; `status` is null when no complete answer came. */
export class MirrorFileError extends Error {
  readonly status: number | null

  constructor(url: string, status: number | null, reason = `HTTP ${status}`) {
    super(`${url}: ${reason}`)
    this.name = "MirrorFileError"
    this.status = status
  }
}

/** A download without a byte this long is given up (checked every STALL_CHECK_MS, so a suspended page does not count). */
const STALL_CHECK_MS = 5_000
const STALL_CHECKS = 3

/**
 * Bytes received by every mirror download together: a request waiting for one of the browser's connections is not
 * stalled while the others move on.
 */
let received = 0

/** A different root of the raw-bundle mirror (a staging or local copy); null: the asset CDN's `/raw-bundles`. */
export function configuredContentRoot(): string | null {
  return import.meta.env?.VITE_HARUKI_COSTUME3D_CONTENT_ROOT?.trim().replace(/\/+$/, "") || null
}

/**
 * The routes of a mirror URL in the order to try them. The China route has a second one, the same path on `global`
 * (first while the China host is down); the other roots stand alone, so newer content never falls back to the China
 * mirror, which can lag behind. So does a configured root, whatever its host.
 */
export function mirrorRoutes(url: string): string[] {
  const twin = configuredContentRoot() == null ? resolveAssetHostTwinUrl(url) : null
  if (!twin) {
    return [url]
  }
  return isAssetHostDown(url) ? [twin, url] : [url, twin]
}

/** The file is not on that host (a 4xx), as opposed to the host failing. */
function isMissing(error: unknown): boolean {
  return error instanceof MirrorFileError && error.status != null && error.status < 500
}

/**
 * Tries a mirror URL on its routes. A failing China host (network error, 5xx, a body cut short) is marked down for the
 * files after this one; a file missing there is not, the mirror may just be a few minutes behind. When no route has
 * the file, `global`'s error is the one reported: it has every file there is.
 */
export async function onMirrorRoutes<T>(
  url: string,
  attempt: (route: string) => Promise<T>,
  signal?: AbortSignal,
): Promise<T> {
  let failure: unknown = null
  for (const route of mirrorRoutes(url)) {
    try {
      return await attempt(route)
    } catch (error) {
      if (signal?.aborted) {
        throw error
      }
      if (route === url && !isMissing(error)) {
        markAssetHostDown(url)
      }
      failure = route === url ? failure ?? error : error
    }
  }
  throw failure
}

/** One file from one URL, the whole body or an error. */
export async function readMirrorFile(
  url: string,
  signal?: AbortSignal,
  fetchFile: FetchMirrorFile = (input, init) => fetch(input, init),
  stallCheckMs = STALL_CHECK_MS,
): Promise<ArrayBuffer> {
  const controller = new AbortController()
  const abort = () => controller.abort(signal?.reason)
  if (signal?.aborted) {
    abort()
  }
  signal?.addEventListener("abort", abort, { once: true })
  let seen = received
  let idleChecks = 0
  let stalled = false
  const timer = setInterval(() => {
    idleChecks = received === seen ? idleChecks + 1 : 0
    seen = received
    if (idleChecks >= STALL_CHECKS) {
      stalled = true
      controller.abort()
    }
  }, stallCheckMs)
  try {
    const response = await fetchFile(url, { signal: controller.signal })
    if (!response.ok) {
      throw new MirrorFileError(url, response.status)
    }
    return await readBody(response)
  } catch (error) {
    if (stalled) {
      throw new MirrorFileError(url, null, "timed out")
    }
    if (error instanceof MirrorFileError || signal?.aborted) {
      throw error
    }
    throw new MirrorFileError(url, null, error instanceof Error ? error.message : String(error))
  } finally {
    clearInterval(timer)
    signal?.removeEventListener("abort", abort)
  }
}

async function readBody(response: Response): Promise<ArrayBuffer> {
  const reader = response.body?.getReader()
  if (!reader) {
    return response.arrayBuffer()
  }
  const chunks: Uint8Array[] = []
  let size = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) {
      break
    }
    chunks.push(value)
    size += value.byteLength
    received += value.byteLength
  }
  const bytes = new Uint8Array(size)
  let offset = 0
  for (const chunk of chunks) {
    bytes.set(chunk, offset)
    offset += chunk.byteLength
  }
  return bytes.buffer
}

/** A mirror file on its route, or on the fallback route when that one fails, is cut short or does not have it. */
export function fetchMirrorFile(url: string, signal?: AbortSignal, fetchFile?: FetchMirrorFile): Promise<ArrayBuffer> {
  return onMirrorRoutes(url, (route) => readMirrorFile(route, signal, fetchFile), signal)
}
