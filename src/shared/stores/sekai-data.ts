import { computed, ref } from "vue"
import { defineStore } from "pinia"
import type { SekaiRegion } from "@/types"
import { SEKAI_REGIONS } from "@/lib/sekai-region"
import {
  formatSekaiMasterVersionLabel,
  normalizeSekaiMasterFileName,
  normalizeSekaiMasterVersionInfo,
  resolveSekaiMasterVersionUrl,
} from "@/shared/sekai/data-sources"
import { readSekaiRegionCacheMeta } from "@/shared/sekai/cache"
import { markMasterVersionInUse } from "@/shared/sekai/master-version-in-use"
import { isMasterCacheCovering } from "@/shared/sekai/master-coverage"
import { postSekaiDataWorkerRequest, subscribeSekaiDataWorker } from "@/shared/sekai/update-client"
import {
  SEKAI_DATA_DEFAULT_MASTER_FILES,
  type SekaiDataUpdatePhase,
  type SekaiDataWorkerEvent,
} from "@/shared/sekai/worker-protocol"

export type SekaiDataRegionStatus = "idle" | "loading" | "ready" | "clearing" | "error"

export type SekaiDataRegionState = {
  region: SekaiRegion
  status: SekaiDataRegionStatus
  phase: SekaiDataUpdatePhase | null
  refreshing: boolean
  progress: number
  masterDisplayVersion: string | null
  masterFetchVersion: string | null
  masterLocalVersion: string | null
  masterRemoteVersion: string | null
  musicMetasUpdatedAt: number | null
  files: string[]
  error: string | null
  updatedAt: number | null
  checkedAt: number | null
}

export type SekaiDataQueueItem = {
  id: string
  region: SekaiRegion
  status: "queued" | "running" | "done" | "error"
  phase: SekaiDataUpdatePhase
  progress: number
  fileName: string | null
  total: number | null
  current: number | null
  cacheHit: boolean | null
  error: string | null
  createdAt: number
  updatedAt: number
}

type ActiveRegionRequest = {
  files: string[]
  optionalFiles: string[]
  force: boolean
  musicMetas: boolean
  promise: Promise<void>
}

type QueuedRegionRequest = {
  files: string[]
  optionalFiles: string[]
  force: boolean
  musicMetas: boolean
  promise: Promise<void>
  resolve: () => void
  reject: (error: Error) => void
}

type RegionRemoteVerification = {
  masterAt: number
  musicMetasAt: number | null
}

// Skip re-checking remote master versions when the region was verified against
// the CDN this recently. Tab/page switches inside the window render straight
// from IndexedDB instead of waiting on the version round trip.
const REGION_VERIFY_TTL_MS = 10 * 60 * 1000
const VERSION_CHECK_TIMEOUT_MS = 10_000

export const useSekaiDataStore = defineStore("sekai-data", () => {
  const regionStates = ref<Record<SekaiRegion, SekaiDataRegionState>>(createInitialRegionStates())
  const queue = ref<SekaiDataQueueItem[]>([])
  const latestQueueItems = computed(() => queue.value.slice(0, 8))
  let workerSubscribed = false
  const activeRequests = new Map<SekaiRegion, ActiveRegionRequest>()
  const queuedRequests = new Map<SekaiRegion, QueuedRegionRequest>()
  const remoteVerifications = new Map<SekaiRegion, RegionRemoteVerification>()
  const cacheStateLoads = new Map<SekaiRegion, Promise<void>>()
  let initialCacheLoadStarted = false
  const requestResolvers = new Map<string, {
    resolve: () => void
    reject: (error: Error) => void
  }>()

  initializeCacheStates()

  function initializeCacheStates() {
    if (initialCacheLoadStarted || typeof indexedDB === "undefined") {
      return
    }

    initialCacheLoadStarted = true
    for (const region of SEKAI_REGIONS) {
      void loadRegionCacheState(region)
    }
  }

  async function loadRegionCacheState(region: SekaiRegion) {
    const currentLoad = cacheStateLoads.get(region)
    if (currentLoad) {
      return currentLoad
    }

    const promise = readRegionCacheState(region).finally(() => {
      cacheStateLoads.delete(region)
    })
    cacheStateLoads.set(region, promise)
    return promise
  }

  /** Read again once its version is marked: another tab could have replaced and deleted it before. */
  async function readRegionCacheMetaInUse(region: SekaiRegion) {
    let marked: string | null = null
    for (;;) {
      const meta = await readSekaiRegionCacheMeta(region)
      const version = meta?.master?.fetchVersion ?? null
      if (version === marked) {
        return meta
      }
      marked = version
      await markMasterVersionInUse(region, version)
    }
  }

  async function readRegionCacheState(region: SekaiRegion) {
    try {
      const meta = await readRegionCacheMetaInUse(region)
      const updatedAt = Math.max(meta?.master?.updatedAt ?? 0, meta?.musicMetas?.updatedAt ?? 0)
      if (!meta?.master) {
        updateRegionState(region, {
          status: "idle",
          masterDisplayVersion: null,
          masterFetchVersion: null,
          masterLocalVersion: null,
          musicMetasUpdatedAt: meta?.musicMetas?.updatedAt ?? null,
          files: [],
          updatedAt: updatedAt > 0 ? updatedAt : null,
          checkedAt: Date.now(),
        })
        return
      }

      updateRegionState(region, {
        status: "ready",
        masterDisplayVersion: meta.master.displayVersion,
        masterFetchVersion: meta.master.fetchVersion,
        masterLocalVersion: formatSekaiMasterVersionLabel(region, meta.master.dataVersion, meta.master.cdnVersion),
        musicMetasUpdatedAt: meta.musicMetas?.updatedAt ?? null,
        files: meta.master.files,
        updatedAt: updatedAt > 0 ? updatedAt : null,
        checkedAt: Date.now(),
        error: null,
      })
    } catch (error) {
      updateRegionState(region, {
        status: "error",
        error: error instanceof Error ? error.message : String(error),
        checkedAt: Date.now(),
      })
    }
  }

  async function ensureRegionData(
    region: SekaiRegion,
    options: {
      force?: boolean
      files?: readonly string[]
      /** Files (subset of `files`) whose 404 must not fail the request; stored as `[]`. */
      optionalFiles?: readonly string[]
      musicMetas?: boolean
    } = {},
  ) {
    await ensureRegionCacheStateLoaded(region)
    const requestedFiles = normalizeFileList(options.files)
    const optionalFiles = mergeFileLists([], options.optionalFiles ?? [])
    const force = options.force === true
    const musicMetas = options.musicMetas !== false
    if (!force && isRegionVerificationFresh(region, requestedFiles, optionalFiles, musicMetas)) {
      return
    }

    const activeRequest = activeRequests.get(region)
    if (activeRequest) {
      if (
        !force
        && !activeRequest.force
        && isFileSubset(requestedFiles, activeRequest.files)
        && (!musicMetas || activeRequest.musicMetas)
      ) {
        return activeRequest.promise
      }

      return queueRegionRequest(region, { force, files: requestedFiles, optionalFiles, musicMetas })
    }

    return startRegionDataRequest(region, { force, files: requestedFiles, optionalFiles, musicMetas })
  }

  /**
   * True when the region's cache already covers the requested files and was
   * verified against the remote recently enough to skip another check.
   */
  function isRegionVerificationFresh(
    region: SekaiRegion,
    requestedFiles: readonly string[],
    optionalFiles: readonly string[],
    musicMetas: boolean,
  ): boolean {
    const verification = remoteVerifications.get(region)
    if (!verification || Date.now() - verification.masterAt >= REGION_VERIFY_TTL_MS) {
      return false
    }

    if (musicMetas
      && (verification.musicMetasAt == null || Date.now() - verification.musicMetasAt >= REGION_VERIFY_TTL_MS)) {
      return false
    }

    // Optional files a dump never ships (or whose download was skipped) are
    // not in the listing; they must not turn every ensure into a new worker
    // round-trip within the TTL. That holds for the files this request
    // calls optional as much as for the ones that always are.
    const state = regionStates.value[region]
    return Boolean(state.masterFetchVersion) && isMasterCacheCovering(state.files, requestedFiles, optionalFiles)
  }

  async function checkRegionRemoteVersion(region: SekaiRegion) {
    try {
      const response = await fetch(resolveSekaiMasterVersionUrl(region), {
        cache: "no-store",
        signal: AbortSignal.timeout(VERSION_CHECK_TIMEOUT_MS),
      })
      if (!response.ok) {
        return
      }

      const versionInfo = normalizeSekaiMasterVersionInfo(await response.json())
      updateRegionState(region, {
        masterRemoteVersion: formatSekaiMasterVersionLabel(region, versionInfo.dataVersion, versionInfo.cdnVersion),
      })
    } catch {
      // Remote version checks are informational and should not break settings.
    }
  }

  async function ensureRegionCacheStateLoaded(region: SekaiRegion) {
    if (regionStates.value[region].checkedAt != null) {
      return
    }

    await loadRegionCacheState(region)
  }

  function startRegionDataRequest(
    region: SekaiRegion,
    options: { force: boolean; files: string[]; optionalFiles: string[]; musicMetas: boolean },
  ) {
    const requestedFiles = options.files
    const hasCache = Boolean(regionStates.value[region].masterFetchVersion)
    startQueueItem(region, options.force ? "fetching-master" : "checking")
    let requestId = queue.value[0]?.id ?? `pending:${region}`
    let resolveRequest: () => void = () => {}
    let rejectRequest: (error: Error) => void = () => {}
    const promise = new Promise<void>((resolve, reject) => {
      resolveRequest = resolve
      rejectRequest = reject
    })
    activeRequests.set(region, {
      files: requestedFiles,
      optionalFiles: options.optionalFiles,
      force: options.force,
      musicMetas: options.musicMetas,
      promise,
    })
    requestResolvers.set(requestId, { resolve: resolveRequest, reject: rejectRequest })
    try {
      ensureWorkerSubscription()
      const postedRequestId = postSekaiDataWorkerRequest({
        type: "ensure-region",
        region,
        force: options.force,
        files: requestedFiles,
        optionalFiles: options.optionalFiles.length > 0 ? options.optionalFiles : undefined,
        musicMetas: options.musicMetas,
      })
      requestResolvers.delete(requestId)
      requestId = postedRequestId
      requestResolvers.set(requestId, { resolve: resolveRequest, reject: rejectRequest })
      replaceLatestQueueId(region, requestId)
    } catch (error) {
      handleWorkerEvent({
        type: "error",
        requestId: queue.value[0]?.id ?? `pending:${region}`,
        region,
        message: error instanceof Error ? error.message : String(error),
      })
      return promise
    }
    updateRegionState(region, {
      status: hasCache ? "ready" : "loading",
      phase: options.force ? "fetching-master" : "checking",
      refreshing: true,
      progress: hasCache ? 5 : 0,
      error: null,
    })
    return promise
  }

  function queueRegionRequest(
    region: SekaiRegion,
    request: { force: boolean; files: string[]; optionalFiles: string[]; musicMetas: boolean },
  ) {
    const existing = queuedRequests.get(region)
    if (existing) {
      existing.force = existing.force || request.force
      existing.files = mergeFileLists(existing.files, request.files)
      existing.optionalFiles = mergeFileLists(existing.optionalFiles, request.optionalFiles)
      existing.musicMetas = existing.musicMetas || request.musicMetas
      return existing.promise
    }

    let resolveQueued: () => void = () => {}
    let rejectQueued: (error: Error) => void = () => {}
    const queuedRequest: QueuedRegionRequest = {
      force: request.force,
      files: request.files,
      optionalFiles: request.optionalFiles,
      musicMetas: request.musicMetas,
      promise: new Promise<void>((resolve, reject) => {
        resolveQueued = resolve
        rejectQueued = reject
      }),
      resolve: () => resolveQueued(),
      reject: (error) => rejectQueued(error),
    }
    queuedRequests.set(region, queuedRequest)
    void activeRequests.get(region)?.promise.finally(() => {
      if (queuedRequests.get(region) !== queuedRequest) {
        return
      }

      queuedRequests.delete(region)
      startRegionDataRequest(region, {
        force: queuedRequest.force,
        files: queuedRequest.files,
        optionalFiles: queuedRequest.optionalFiles,
        musicMetas: queuedRequest.musicMetas,
      }).then(queuedRequest.resolve, queuedRequest.reject)
    }).catch(() => {})
    return queuedRequest.promise
  }

  function refreshRegionData(region: SekaiRegion, files?: readonly string[]) {
    void ensureRegionData(region, { force: true, files })
  }

  function clearRegionData(region: SekaiRegion) {
    let requestId: string
    try {
      ensureWorkerSubscription()
      requestId = postSekaiDataWorkerRequest({
        type: "clear-region",
        region,
      })
    } catch (error) {
      updateRegionState(region, {
        status: regionStates.value[region].masterFetchVersion ? "ready" : "error",
        refreshing: false,
        error: error instanceof Error ? error.message : String(error),
      })
      return
    }

    queue.value.unshift(createQueueItem(requestId, region, "clearing"))
    trimQueue()
    updateRegionState(region, {
      status: "clearing",
      phase: "clearing",
      refreshing: true,
      progress: 0,
      error: null,
    })
  }

  function handleWorkerEvent(event: SekaiDataWorkerEvent) {
    if (event.type === "progress") {
      patchQueueItem(event.requestId, {
        status: "running",
        phase: event.phase,
        progress: event.progress,
        fileName: event.fileName ?? null,
        total: event.total ?? null,
        current: event.current ?? null,
      })
      updateRegionState(event.region, {
        phase: event.phase,
        refreshing: true,
        progress: event.progress,
      })
      return
    }

    if (event.type === "done") {
      void markMasterVersionInUse(event.region, event.fetchVersion)
      const verifiedAt = Date.now()
      remoteVerifications.set(event.region, {
        masterAt: verifiedAt,
        musicMetasAt: event.musicMetasChecked
          ? verifiedAt
          : remoteVerifications.get(event.region)?.musicMetasAt ?? null,
      })
      resolveRequest(event.requestId, event.region)
      patchQueueItem(event.requestId, {
        status: "done",
        phase: "ready",
        progress: 100,
        cacheHit: event.cacheHit,
      })
      updateRegionState(event.region, {
        status: "ready",
        phase: "ready",
        refreshing: false,
        progress: 100,
        masterDisplayVersion: event.displayVersion,
        masterFetchVersion: event.fetchVersion,
        masterLocalVersion: formatSekaiMasterVersionLabel(event.region, event.dataVersion ?? event.displayVersion, event.cdnVersion),
        masterRemoteVersion: formatSekaiMasterVersionLabel(event.region, event.dataVersion ?? event.displayVersion, event.cdnVersion),
        musicMetasUpdatedAt: event.musicMetasUpdatedAt,
        files: event.files,
        error: null,
        checkedAt: Date.now(),
        updatedAt: event.updatedAt,
      })
      return
    }

    if (event.type === "cleared") {
      void markMasterVersionInUse(event.region, null)
      remoteVerifications.delete(event.region)
      resolveRequest(event.requestId, event.region)
      patchQueueItem(event.requestId, {
        status: "done",
        phase: "ready",
        progress: 100,
      })
      updateRegionState(event.region, createRegionState(event.region))
      return
    }

    const error = new Error(event.message)
    rejectRequest(event.requestId, event.region, error)
    patchQueueItem(event.requestId, {
      status: "error",
      error: event.message,
    })
    // The manifest itself was unreachable: a queued follow-up (other files
    // for the same region) would only spend another retry run on the same
    // dead CDN while its page sits on a skeleton. Fail it now; an explicit
    // retry (force) still goes through.
    if (event.stage === "version") {
      const queued = queuedRequests.get(event.region)
      if (queued && !queued.force) {
        queuedRequests.delete(event.region)
        queued.reject(error)
      }
    }
    // A failed refresh must not take previously cached data out of service:
    // when the region still has a usable cache, stay "ready" so consumers
    // (e.g. deck recommend) keep working offline from IndexedDB.
    const hasCache = Boolean(regionStates.value[event.region].masterFetchVersion)
    updateRegionState(event.region, {
      status: hasCache ? "ready" : "error",
      phase: null,
      refreshing: false,
      progress: 0,
      error: event.message,
      checkedAt: Date.now(),
    })
  }

  function resolveRequest(requestId: string, region: SekaiRegion) {
    requestResolvers.get(requestId)?.resolve()
    requestResolvers.delete(requestId)
    activeRequests.delete(region)
  }

  function rejectRequest(requestId: string, region: SekaiRegion, error: Error) {
    requestResolvers.get(requestId)?.reject(error)
    requestResolvers.delete(requestId)
    activeRequests.delete(region)
  }

  function ensureWorkerSubscription() {
    if (workerSubscribed || typeof Worker === "undefined") {
      return
    }

    workerSubscribed = true
    subscribeSekaiDataWorker((event) => {
      handleWorkerEvent(event)
    })
  }

  function startQueueItem(region: SekaiRegion, phase: SekaiDataUpdatePhase) {
    queue.value.unshift(createQueueItem(`pending:${region}:${Date.now()}`, region, phase))
    trimQueue()
  }

  function trimQueue() {
    const maxItems = 20
    if (queue.value.length > maxItems) {
      queue.value.splice(maxItems)
    }
  }

  function replaceLatestQueueId(region: SekaiRegion, requestId: string) {
    const item = queue.value.find((candidate) => candidate.region === region && candidate.id.startsWith("pending:"))
    if (item) {
      item.id = requestId
      item.updatedAt = Date.now()
    }
  }

  function patchQueueItem(id: string, patch: Partial<SekaiDataQueueItem>) {
    const item = queue.value.find((candidate) => candidate.id === id)
    if (!item) {
      return
    }

    Object.assign(item, patch, { updatedAt: Date.now() })
  }

  function updateRegionState(region: SekaiRegion, patch: Partial<SekaiDataRegionState>) {
    regionStates.value = {
      ...regionStates.value,
      [region]: {
        ...regionStates.value[region],
        ...patch,
      },
    }
  }

  return {
    regionStates,
    queue,
    latestQueueItems,
    loadRegionCacheState,
    ensureRegionCacheStateLoaded,
    checkRegionRemoteVersion,
    ensureRegionData,
    refreshRegionData,
    clearRegionData,
  }
})

function normalizeFileList(files: readonly string[] | undefined): string[] {
  const rawFiles = files?.length ? files : [...SEKAI_DATA_DEFAULT_MASTER_FILES]
  return mergeFileLists(rawFiles, [])
}

function mergeFileLists(first: readonly string[], second: readonly string[]): string[] {
  return [...new Set([...first, ...second].map(normalizeSekaiMasterFileName).filter(Boolean))]
}

function isFileSubset(files: readonly string[], candidateFiles: readonly string[]): boolean {
  return files.every((fileName) => candidateFiles.includes(fileName))
}

function createInitialRegionStates(): Record<SekaiRegion, SekaiDataRegionState> {
  return SEKAI_REGIONS.reduce((acc, region) => {
    acc[region] = createRegionState(region)
    return acc
  }, {} as Record<SekaiRegion, SekaiDataRegionState>)
}

function createRegionState(region: SekaiRegion): SekaiDataRegionState {
  return {
    region,
    status: "idle",
    phase: null,
    refreshing: false,
    progress: 0,
    masterDisplayVersion: null,
    masterFetchVersion: null,
    masterLocalVersion: null,
    masterRemoteVersion: null,
    musicMetasUpdatedAt: null,
    files: [],
    error: null,
    updatedAt: null,
    checkedAt: null,
  }
}

function createQueueItem(
  id: string,
  region: SekaiRegion,
  phase: SekaiDataUpdatePhase,
): SekaiDataQueueItem {
  const now = Date.now()
  return {
    id,
    region,
    status: "queued",
    phase,
    progress: 0,
    fileName: null,
    total: null,
    current: null,
    cacheHit: null,
    error: null,
    createdAt: now,
    updatedAt: now,
  }
}
