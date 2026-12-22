import {
  manifestListsSekaiMasterFile,
  normalizeSekaiMasterFileName,
  normalizeSekaiMasterVersionInfo,
  resolveSekaiMasterFetchVersion,
  resolveSekaiMasterFileUrl,
  resolveSekaiMasterRepo,
  resolveSekaiMasterVersionUrl,
  resolveSekaiMusicMetasUrl,
} from "./data-sources"
import {
  clearSekaiRegionCache,
  copySekaiMasterFiles,
  deleteSupersededMasterVersions,
  readSekaiRegionCacheMeta,
  readStoredMasterFileNames,
  storeMissingMasterExtracts,
  updateSekaiRegionCacheMeta,
  writeSekaiMasterFiles,
  writeSekaiMusicMetas,
} from "./cache"
import { holdMasterVersion } from "./master-version-lock"
import {
  SEKAI_DATA_DEFAULT_MASTER_FILES,
  SEKAI_DATA_OPTIONAL_MASTER_FILES,
  type SekaiDataWorkerErrorStage,
  type SekaiDataWorkerEvent,
  type SekaiDataWorkerRequest,
  type SekaiDataUpdatePhase,
} from "./worker-protocol"
import type { SekaiMasterCacheState, SekaiMasterVersionInfo, SekaiMusicMetasCacheState } from "./types"
import type { SekaiRegion } from "@/types"
import type { DedicatedWorkerScope } from "@/lib/worker-scope"
import { loadSekaiMasterDownload } from "./compact-master"
import { requireMasterRows } from "./master-shape"
import { DEFAULT_FETCH_RETRY_POLICY, planFetchRetry } from "./fetch-retry"

const workerScope = globalThis as unknown as DedicatedWorkerScope<SekaiDataWorkerRequest, SekaiDataWorkerEvent>
const OPTIONAL_MASTER_FILE_SET = new Set<string>(SEKAI_DATA_OPTIONAL_MASTER_FILES)
/** Downloads at once, whichever request they belong to. */
const MASTER_FILE_FETCH_CONCURRENCY = 6
/** Requests of a page, and of the next one, that start this soon after each other share one manifest. */
const MANIFEST_SHARE_MS = 60_000
/** Old versions are deleted once the page has read what it asked for. */
const CLEAN_UP_DELAY_MS = 5000

workerScope.onmessage = (event: MessageEvent<SekaiDataWorkerRequest>) => {
  void handleRequest(event.data)
}

/** An ensure failure tagged with the step it died in (reported to the store). */
class StageError extends Error {
  readonly stage: SekaiDataWorkerErrorStage

  constructor(stage: SekaiDataWorkerErrorStage, cause: unknown) {
    super(cause instanceof Error ? cause.message : String(cause))
    this.name = "SekaiDataStageError"
    this.stage = stage
  }
}

async function withStage<T>(stage: SekaiDataWorkerErrorStage, task: () => Promise<T>): Promise<T> {
  try {
    return await task()
  } catch (error) {
    throw error instanceof StageError ? error : new StageError(stage, error)
  }
}

async function handleRequest(request: SekaiDataWorkerRequest): Promise<void> {
  try {
    if (request.type === "prepare-region") {
      // The request that needs the answer reports what went wrong.
      await loadVersionInfo(request.region, false).catch(() => undefined)
      return
    }

    if (request.type === "clear-region") {
      postProgress(request.requestId, request.region, "clearing", 5)
      await withStage("cache", () => clearSekaiRegionCache(request.region))
      postEvent({ type: "cleared", requestId: request.requestId, region: request.region })
      return
    }

    await ensureRegion(request)
  } catch (error) {
    postEvent({
      type: "error",
      requestId: request.requestId,
      region: request.region,
      message: error instanceof Error ? error.message : String(error),
      stage: error instanceof StageError ? error.stage : undefined,
    })
  }
  scheduleCleanUp()
}

let cleanUpTimer: ReturnType<typeof setTimeout> | null = null

function scheduleCleanUp() {
  if (cleanUpTimer != null) {
    clearTimeout(cleanUpTimer)
  }
  cleanUpTimer = setTimeout(() => void deleteSupersededMasterVersions(), CLEAN_UP_DELAY_MS)
}

type SharedManifest = {
  loadedAt: number
  /** Asked for by a retry or a refresh, and not answered yet. */
  freshOnItsWay: boolean
  versionInfo: Promise<SekaiMasterVersionInfo>
}

const manifests = new Map<SekaiRegion, SharedManifest>()

/**
 * The region's manifest; a failed one is not kept. `fresh` never takes an
 * earlier answer, but a retry asks for every table of the page at once, and
 * those requests share one.
 */
function loadVersionInfo(region: SekaiRegion, fresh: boolean): Promise<SekaiMasterVersionInfo> {
  const shared = manifests.get(region)
  if (shared && (fresh ? shared.freshOnItsWay : Date.now() - shared.loadedAt < MANIFEST_SHARE_MS)) {
    return shared.versionInfo
  }
  const versionInfo = fetchJson(resolveSekaiMasterVersionUrl(region)).then(normalizeSekaiMasterVersionInfo)
  const entry: SharedManifest = { loadedAt: Date.now(), freshOnItsWay: fresh, versionInfo }
  manifests.set(region, entry)
  versionInfo.then(() => {
    entry.freshOnItsWay = false
  }, () => {
    if (manifests.get(region) === entry) {
      manifests.delete(region)
    }
  })
  return versionInfo
}

type EnsureRegionRequest = Extract<SekaiDataWorkerRequest, { type: "ensure-region" }>

async function ensureRegion(request: EnsureRegionRequest) {
  const region = request.region
  postProgress(request.requestId, region, "checking", 5)
  const versionInfo = await withStage("version", () => loadVersionInfo(region, request.force === true))
  const fetchVersion = resolveSekaiMasterFetchVersion(region, versionInfo)
  // Until its metadata is written, another tab could take the new version for a leftover.
  const release = await holdMasterVersion(region, fetchVersion)
  try {
    await ensureRegionVersion(request, versionInfo, fetchVersion)
    // Whatever was asked for: a page does not ask for tables it finds stored.
    await afterDone(() => storeMissingMasterExtracts(region, fetchVersion))
  } finally {
    release()
  }
}

async function ensureRegionVersion(request: EnsureRegionRequest, versionInfo: SekaiMasterVersionInfo, fetchVersion: string) {
  const region = request.region
  const files = normalizeFileList(request.files)
  const optionalFiles = new Set<string>([
    ...OPTIONAL_MASTER_FILE_SET,
    ...(request.optionalFiles ?? []).map(normalizeSekaiMasterFileName),
  ])
  const includeMusicMetas = request.musicMetas !== false
  const displayVersion = versionInfo.dataVersion
  const musicMetasBaseUrl = resolveSekaiMusicMetasUrl(region)
  const musicMetasRemoteState = includeMusicMetas
    ? await withStage("music-metas", () => fetchMusicMetasRemoteState(musicMetasBaseUrl))
    : null
  const cachedMeta = await withStage("cache", () => readSekaiRegionCacheMeta(region))
  const cachedMaster = cachedMeta?.master?.fetchVersion === fetchVersion ? cachedMeta.master : null
  /** The version this one replaces. */
  const formerMaster = cachedMaster ? null : cachedMeta?.master ?? null
  const masterCacheHit = !request.force
    && cachedMaster != null
    && files.every((fileName) => cachedMaster.files.includes(fileName))
  const musicMetasCacheHit = musicMetasRemoteState == null
    || musicMetasCacheMatches(cachedMeta?.musicMetas, musicMetasBaseUrl, musicMetasRemoteState)

  if (masterCacheHit && musicMetasCacheHit) {
    postEvent({
      type: "done",
      requestId: request.requestId,
      region,
      cacheHit: true,
      dataVersion: versionInfo.dataVersion,
      cdnVersion: versionInfo.cdnVersion,
      displayVersion: cachedMaster.displayVersion,
      fetchVersion,
      files: cachedMaster.files,
      musicMetasUpdatedAt: cachedMeta?.musicMetas?.updatedAt ?? null,
      musicMetasChecked: includeMusicMetas,
      updatedAt: resolveCacheUpdatedAt(cachedMaster, cachedMeta?.musicMetas ?? null),
    })
    if (!cachedMaster.hashes) {
      await afterDone(() => rememberMasterFiles(region, fetchVersion, versionInfo, []))
    }
    return
  }

  // Optional files that failed transiently are neither written nor listed
  // as cached, so the next ensure requests them again.
  let storedFiles = files
  let changed = false
  if (!masterCacheHit) {
    if (formerMaster) {
      // The version before the former one may still be there, and three take a lot of room.
      await deleteSupersededMasterVersions()
    }
    const present = new Set(request.force ? [] : await withStage("cache", () => withRoom(() => takeOverMasterFiles({
      region,
      files,
      former: formerMaster,
      fetchVersion,
      versionInfo,
    }))))
    const filesToFetch = files.filter((fileName) => !present.has(fileName))
    const downloaded = await withStage("master", () => downloadMasterFiles({
      filesToFetch,
      optionalFiles,
      region,
      fetchVersion,
      requestId: request.requestId,
      versionInfo,
    }))
    storedFiles = files.filter((fileName) => present.has(fileName) || downloaded.has(fileName))
    changed = filesToFetch.length > 0
  }

  let musicMetas: unknown = null
  if (musicMetasRemoteState != null && !musicMetasCacheHit) {
    postProgress(request.requestId, region, "fetching-music-metas", 72)
    musicMetas = await withStage(
      "music-metas",
      async () => requireMasterRows(
        "music_metas",
        await fetchJson(resolveSekaiMusicMetasUrl(region, musicMetasRemoteState.cacheKey ?? Date.now())),
      ),
    )
  }

  postProgress(request.requestId, region, "writing-cache", 88)
  const now = Date.now()
  const nextMeta = await withStage("cache", () => withRoom(async () => {
    if (musicMetas != null && musicMetasRemoteState != null) {
      await writeSekaiMusicMetas(region, musicMetas, musicMetasBaseUrl, displayVersion, musicMetasRemoteState)
    }
    return updateSekaiRegionCacheMeta(region, (stored) => ({
      region,
      master: resolveNextMasterMeta({
        cachedMaster: stored?.master ?? null,
        fetchVersion,
        files: storedFiles,
        changed,
        region,
        versionInfo,
        now,
      }),
      musicMetas: musicMetas == null || musicMetasRemoteState == null
        ? stored?.musicMetas ?? null
        : {
            url: musicMetasBaseUrl,
            pairedMasterDisplayVersion: displayVersion,
            etag: musicMetasRemoteState.etag,
            lastModified: musicMetasRemoteState.lastModified,
            contentLength: musicMetasRemoteState.contentLength,
            updatedAt: now,
          },
    }))
  }))

  postEvent({
    type: "done",
    requestId: request.requestId,
    region,
    cacheHit: false,
    dataVersion: versionInfo.dataVersion,
    cdnVersion: versionInfo.cdnVersion,
    displayVersion,
    fetchVersion,
    files: nextMeta.master?.files ?? storedFiles,
    musicMetasUpdatedAt: nextMeta.musicMetas?.updatedAt ?? null,
    musicMetasChecked: includeMusicMetas,
    updatedAt: resolveCacheUpdatedAt(nextMeta.master, nextMeta.musicMetas),
  })

  if (formerMaster) {
    // What other pages use of the former version goes along before it is deleted.
    await afterDone(async () => {
      const taken = await takeOverMasterFiles({ region, files: formerMaster.files, former: formerMaster, fetchVersion, versionInfo })
      await rememberMasterFiles(region, fetchVersion, versionInfo, taken)
    })
  }
}

let housekeeping = Promise.resolve()

/**
 * Housekeeping for the next update: the request is answered, so a failure
 * costs a download and nothing else. One task at a time: requests that ran
 * side by side would each copy the same big tables.
 */
function afterDone(task: () => Promise<void>): Promise<void> {
  housekeeping = housekeeping.then(task).catch((error: unknown) => {
    console.warn("Master data housekeeping failed", error)
  })
  return housekeeping
}

/**
 * Which of `files` are stored for the new version, after copying the ones
 * whose content the former version already has: most updates change a few
 * small tables and leave the big ones as they were.
 */
async function takeOverMasterFiles(input: {
  region: SekaiRegion
  files: readonly string[]
  former: SekaiMasterCacheState | null
  fetchVersion: string
  versionInfo: SekaiMasterVersionInfo
}): Promise<string[]> {
  const { region, files, former, fetchVersion, versionInfo } = input
  const stored = new Set(await readStoredMasterFileNames(region, fetchVersion))
  const present = files.filter((fileName) => stored.has(fileName))
  const unchanged = files.filter((fileName) => !stored.has(fileName)
    && former?.hashes?.[fileName] !== undefined
    && former.hashes[fileName] === versionInfo.files[fileName])
  return former && unchanged.length > 0
    ? [...present, ...await copySekaiMasterFiles(region, former.fetchVersion, fetchVersion, unchanged)]
    : present
}

/** Lists further stored files in the region's metadata, unless the region has moved on. */
async function rememberMasterFiles(
  region: SekaiRegion,
  fetchVersion: string,
  versionInfo: SekaiMasterVersionInfo,
  files: readonly string[],
): Promise<void> {
  await updateSekaiRegionCacheMeta(region, (stored) => {
    const master = stored?.master
    if (!stored || master?.fetchVersion !== fetchVersion) {
      return null
    }
    const listed = mergeFileLists(master.files, files)
    return { ...stored, master: { ...master, files: listed, hashes: resolveMasterFileHashes(versionInfo, listed) } }
  })
}

/** Tries a write that found the storage full once more without the versions nobody reads any more. */
async function withRoom<T>(write: () => Promise<T>): Promise<T> {
  try {
    return await write()
  } catch (error) {
    if (!(error instanceof DOMException && error.name === "QuotaExceededError")) {
      throw error
    }
    await deleteSupersededMasterVersions()
    return write()
  }
}

// Transient network failures ("Failed to fetch") and gateway hiccups are
// common on flaky CDN paths; retry briefly before surfacing an error. The
// master CDN also sits behind a WAF that answers bursts with a transient 403
// or an HTML challenge page (HTTP 200, text/html) — both clear on a paced
// retry, so they are treated as retryable rather than as hard failures.
// A dead CDN must still fail fast: `planFetchRetry` bounds every attempt's
// time-to-headers and the whole retry run after the first failure, so pages
// get their error (and cached data keeps serving) within seconds instead of
// after the browser's own multi-minute connect timeouts.

/** ±30 % jitter so parallel file workers do not re-burst in lockstep. */
function jitter(delayMs: number): number {
  // Not a security decision, but Web Crypto is always there in a worker and
  // keeps the PRNG lint quiet.
  const unit = crypto.getRandomValues(new Uint32Array(1))[0] / 0x1_0000_0000
  return Math.round(delayMs * (0.7 + unit * 0.6))
}

function isTransientStatus(status: number): boolean {
  return status >= 500 || status === 429 || status === 403
}

function isHtmlChallengeResponse(response: Response): boolean {
  if (!response.ok) {
    return false
  }
  const contentType = response.headers.get("content-type") ?? ""
  return /text\/html/i.test(contentType)
}

/**
 * `fetch` that gives up when the response headers take longer than
 * `timeoutMs`. Only the wait for headers is bounded: once they arrived the
 * timer is cleared, so a slow body (cards.json is tens of megabytes) is never
 * cut off.
 */
async function fetchWithHeaderTimeout(url: string, init: RequestInit | undefined, timeoutMs: number): Promise<Response> {
  const controller = new AbortController()
  let timedOut = false
  const timer = setTimeout(() => {
    timedOut = true
    controller.abort()
  }, timeoutMs)
  try {
    return await fetch(url, { ...init, signal: controller.signal })
  } catch (error) {
    throw timedOut ? new Error(`Timed out fetching ${url} (${timeoutMs} ms)`) : error
  } finally {
    clearTimeout(timer)
  }
}

async function fetchWithRetry(url: string, init?: RequestInit): Promise<Response> {
  let lastError: unknown
  let firstFailureAt: number | null = null
  for (let attempt = 0; ; attempt += 1) {
    const elapsed = firstFailureAt == null ? 0 : Date.now() - firstFailureAt
    const plan = planFetchRetry(attempt, elapsed, DEFAULT_FETCH_RETRY_POLICY, jitter)
    if (!plan) {
      break
    }
    if (plan.delayMs > 0) {
      await new Promise((resolve) => setTimeout(resolve, plan.delayMs))
    }
    try {
      const response = await fetchWithHeaderTimeout(url, init, plan.timeoutMs)
      if (isTransientStatus(response.status)) {
        lastError = new Error(`Failed to fetch ${url}: ${response.status}`)
      } else if (isHtmlChallengeResponse(response)) {
        lastError = new Error(`Unexpected HTML response from ${url}`)
      } else {
        return response
      }
    } catch (error) {
      lastError = error
    }
    firstFailureAt ??= Date.now()
  }
  throw lastError
}

async function fetchJson(url: string): Promise<unknown> {
  const response = await fetchWithRetry(url, { cache: "no-store" })
  if (!response.ok) {
    throw new Error(`Failed to fetch ${url}: ${response.status}`)
  }

  return response.json()
}

/** Marker for an optional file that failed transiently: not persisted, retried next ensure. */
const SKIP_FILE = Symbol("skip-file")

async function fetchMasterFileJson(
  url: string,
  fileName: string,
  optionalFiles: ReadonlySet<string> = OPTIONAL_MASTER_FILE_SET,
): Promise<unknown | typeof SKIP_FILE> {
  const normalizedFileName = normalizeSekaiMasterFileName(fileName)
  const isOptionalFile = optionalFiles.has(normalizedFileName)
  let response: Response
  try {
    response = await fetchWithRetry(url, { cache: "no-store" })
  } catch (error) {
    // A transient failure must not be persisted as "this region has no such
    // file" for the whole master version; leave it out so the next ensure
    // fetches it again. Note a 404 served without CORS headers lands here
    // too (the browser reports it as a network error), so callers must not
    // treat an optional file's absence from the cache listing as "uncached".
    if (isOptionalFile) {
      return SKIP_FILE
    }
    throw error
  }

  if (response.status === 404 && isOptionalFile) {
    return []
  }
  if (!response.ok) {
    if (isOptionalFile) {
      return SKIP_FILE
    }
    throw new Error(`Failed to fetch ${url}: ${response.status}`)
  }

  const data: unknown = await response.json()
  if (isOptionalFile && !Array.isArray(data)) {
    console.error(`[master-data] ${fileName} (${url}) is not a list`)
    return SKIP_FILE
  }
  return requireMasterRows(fileName, data)
}

let freeDownloadSlots = MASTER_FILE_FETCH_CONCURRENCY
const waitingDownloads: (() => void)[] = []

async function withDownloadSlot<T>(download: () => Promise<T>): Promise<T> {
  if (freeDownloadSlots > 0) {
    freeDownloadSlots -= 1
  } else {
    await new Promise<void>((resolve) => waitingDownloads.push(resolve))
  }
  try {
    return await download()
  } finally {
    const next = waitingDownloads.shift()
    if (next) {
      next()
    } else {
      freeDownloadSlots += 1
    }
  }
}

/**
 * Stores each file as soon as it is there, so that no two of the big tables
 * have to be in memory together. Returns the names that were stored.
 */
async function downloadMasterFiles(input: {
  filesToFetch: string[]
  optionalFiles: ReadonlySet<string>
  region: SekaiRegion
  fetchVersion: string
  requestId: string
  versionInfo: SekaiMasterVersionInfo
}): Promise<Set<string>> {
  const { filesToFetch, optionalFiles, region, fetchVersion, requestId, versionInfo } = input
  const stored = new Set<string>()
  const total = filesToFetch.length
  let completed = 0
  let failed = false

  function reportFile(fileName: string, current: number) {
    postProgress(requestId, region, "fetching-master", 10 + Math.round((completed / total) * 55), { fileName, current, total })
  }

  async function downloadFile(fileName: string) {
    const data = await withDownloadSlot(async () => {
      if (failed) {
        return SKIP_FILE
      }
      reportFile(fileName, completed + 1)
      // An optional file the manifest does not list is a known miss for this
      // version: record it as empty without a round trip (the same outcome a
      // 404 would produce). Required files still go to the fallback URL so a
      // manifest gap surfaces as an error instead of silent empty data.
      return optionalFiles.has(fileName) && manifestListsSekaiMasterFile(versionInfo, fileName) === false
        ? []
        : loadSekaiMasterDownload(
            region,
            fileName,
            versionInfo,
            {
              original: (name) => fetchMasterFileJson(resolveSekaiMasterFileUrl(region, name, versionInfo), name, optionalFiles),
              compact: (name) => fetchJson(resolveSekaiMasterFileUrl(region, name, versionInfo)),
            },
          )
    })
    if (data !== SKIP_FILE) {
      await withStage("cache", () => withRoom(() => writeSekaiMasterFiles(region, fetchVersion, { [fileName]: data })))
      stored.add(fileName)
    }
    completed += 1
    reportFile(fileName, completed)
  }

  await Promise.all(filesToFetch.map((fileName) => downloadFile(fileName).catch((error: unknown) => {
    failed = true
    throw error
  })))
  return stored
}

type MusicMetasRemoteState = {
  etag: string | null
  lastModified: string | null
  contentLength: string | null
  cacheKey: string | null
}

async function fetchMusicMetasRemoteState(baseUrl: string): Promise<MusicMetasRemoteState> {
  const response = await fetchWithRetry(resolveMusicMetasProbeUrl(baseUrl), {
    method: "HEAD",
    cache: "no-store",
  })
  if (!response.ok) {
    throw new Error(`Failed to check ${baseUrl}: ${response.status}`)
  }

  const etag = response.headers.get("etag")
  const lastModified = response.headers.get("last-modified")
  const contentLength = response.headers.get("content-length")
  return {
    etag,
    lastModified,
    contentLength,
    cacheKey: etag ?? lastModified ?? contentLength,
  }
}

function musicMetasCacheMatches(
  cachedMeta: SekaiMusicMetasCacheState | null | undefined,
  url: string,
  remoteState: MusicMetasRemoteState,
): boolean {
  if (!cachedMeta || cachedMeta.url !== url) {
    return false
  }

  const checks: Array<["etag" | "lastModified" | "contentLength", string | null]> = [
    ["etag", remoteState.etag],
    ["lastModified", remoteState.lastModified],
    ["contentLength", remoteState.contentLength],
  ]

  return checks.some(([key, remoteValue]) => Boolean(remoteValue) && cachedMeta[key] === remoteValue)
}

function resolveMusicMetasProbeUrl(baseUrl: string): string {
  const separator = baseUrl.includes("?") ? "&" : "?"
  return `${baseUrl}${separator}t=${Date.now()}`
}

function normalizeFileList(files: string[] | undefined): string[] {
  return [...new Set((files ?? SEKAI_DATA_DEFAULT_MASTER_FILES).map(normalizeSekaiMasterFileName).filter(Boolean))]
}

function resolveNextMasterMeta(input: {
  cachedMaster: SekaiMasterCacheState | null
  fetchVersion: string
  files: string[]
  changed: boolean
  region: SekaiRegion
  versionInfo: SekaiMasterVersionInfo
  now: number
}): SekaiMasterCacheState {
  const { fetchVersion, region, versionInfo, now } = input
  const cachedMaster = input.cachedMaster?.fetchVersion === fetchVersion ? input.cachedMaster : null
  const files = mergeFileLists(cachedMaster?.files ?? [], input.files)
  return {
    repo: resolveSekaiMasterRepo(region),
    dataVersion: versionInfo.dataVersion,
    displayVersion: versionInfo.dataVersion,
    fetchVersion,
    cdnVersion: versionInfo.cdnVersion,
    files,
    hashes: resolveMasterFileHashes(versionInfo, files),
    updatedAt: cachedMaster && !input.changed ? cachedMaster.updatedAt : now,
  }
}

/** Only a content hash makes the version stand for exactly these files. */
function resolveMasterFileHashes(versionInfo: SekaiMasterVersionInfo, files: readonly string[]): Record<string, string> {
  return versionInfo.contentHash
    ? Object.fromEntries(files.flatMap((fileName) => {
        const hash = Object.hasOwn(versionInfo.files, fileName) ? versionInfo.files[fileName] : undefined
        return hash ? [[fileName, hash]] : []
      }))
    : {}
}

function mergeFileLists(first: readonly string[], second: readonly string[]): string[] {
  return [...new Set([...first, ...second].map(normalizeSekaiMasterFileName).filter(Boolean))]
}

function resolveCacheUpdatedAt(
  master: SekaiMasterCacheState | null,
  musicMetas: SekaiMusicMetasCacheState | null,
): number | null {
  const updatedAt = Math.max(master?.updatedAt ?? 0, musicMetas?.updatedAt ?? 0)
  return updatedAt > 0 ? updatedAt : null
}

function postProgress(
  requestId: string,
  region: SekaiRegion,
  phase: SekaiDataUpdatePhase,
  progress: number,
  details: Partial<Extract<SekaiDataWorkerEvent, { type: "progress" }>> = {},
) {
  postEvent({
    type: "progress",
    requestId,
    region,
    phase,
    progress,
    ...details,
  })
}

function postEvent(event: SekaiDataWorkerEvent) {
  workerScope.postMessage(event)
}
