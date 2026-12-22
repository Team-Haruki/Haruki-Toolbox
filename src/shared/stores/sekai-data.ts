import { computed, ref } from "vue"
import { defineStore } from "pinia"
import type { SekaiRegion } from "@/types"
import { createRequestId } from "@/lib/request-id"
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

type RegionRequest = {
  files: string[]
  optionalFiles: string[]
  force: boolean
  musicMetas: boolean
}

type ActiveRegionRequest = RegionRequest & {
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
  /** What the worker is fetching, by request id. */
  const activeRequests = new Map<SekaiRegion, Map<string, ActiveRegionRequest>>()
  /** Progress of every request since the region was last idle, finished ones included. */
  const requestProgress = new Map<SekaiRegion, Map<string, number>>()
  const remoteVerifications = new Map<SekaiRegion, RegionRemoteVerification>()
  const cacheStateLoads = new Map<SekaiRegion, Promise<void>>()
  let initialCacheLoadStarted = false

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

  /**
   * Makes sure the region's cache holds `files`. Requests run side by side: a
   * page draws what it has while the big tables are still on their way, and
   * what another request already fetches is waited for, not fetched again.
   */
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

    const pending: Promise<void>[] = []
    let files = requestedFiles
    let needsMusicMetas = musicMetas
    for (const active of activeRequests.get(region)?.values() ?? []) {
      const helps = files.some((fileName) => active.files.includes(fileName)) || (needsMusicMetas && active.musicMetas)
      if (!helps || (force && !active.force)) {
        continue
      }
      pending.push(active.promise)
      files = files.filter((fileName) => !active.files.includes(fileName))
      needsMusicMetas = needsMusicMetas && !active.musicMetas
    }
    if (files.length > 0 || needsMusicMetas) {
      pending.push(startRegionDataRequest(region, {
        force,
        files,
        optionalFiles: optionalFiles.filter((fileName) => files.includes(fileName)),
        musicMetas: needsMusicMetas,
      }))
    }
    await Promise.all(pending)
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

  function startRegionDataRequest(region: SekaiRegion, request: RegionRequest): Promise<void> {
    const requestId = createRequestId()
    const active = activeRequests.get(region) ?? new Map<string, ActiveRegionRequest>()
    activeRequests.set(region, active)
    let settle: Pick<ActiveRegionRequest, "resolve" | "reject"> = { resolve: () => {}, reject: () => {} }
    const promise = new Promise<void>((resolve, reject) => {
      settle = { resolve, reject }
    })
    active.set(requestId, { ...request, promise, ...settle })
    const phase = request.force ? "fetching-master" : "checking"
    queue.value.unshift(createQueueItem(requestId, region, phase))
    trimQueue()
    const hasCache = Boolean(regionStates.value[region].masterFetchVersion)
    updateRegionState(region, {
      status: hasCache ? "ready" : "loading",
      phase,
      refreshing: true,
      progress: reportProgress(region, requestId, 0),
      error: null,
    })
    try {
      ensureWorkerSubscription()
      postSekaiDataWorkerRequest({
        type: "ensure-region",
        requestId,
        region,
        force: request.force,
        files: request.files,
        optionalFiles: request.optionalFiles.length > 0 ? request.optionalFiles : undefined,
        musicMetas: request.musicMetas,
      })
    } catch (error) {
      handleWorkerEvent({
        type: "error",
        requestId,
        region,
        message: error instanceof Error ? error.message : String(error),
      })
    }
    return promise
  }

  /** Notes one request's progress; returns the mean over the region's requests. */
  function reportProgress(region: SekaiRegion, requestId: string, progress: number): number {
    const requests = requestProgress.get(region) ?? new Map<string, number>()
    requests.set(requestId, progress)
    requestProgress.set(region, requests)
    return [...requests.values()].reduce((total, value) => total + value, 0) / requests.size
  }

  /** Forgets a request that ended; `refreshing` and `progress` of the region from then on. */
  function endRequest(region: SekaiRegion, requestId: string): Pick<SekaiDataRegionState, "refreshing" | "progress"> {
    const active = activeRequests.get(region)
    active?.delete(requestId)
    if (active?.size) {
      return { refreshing: true, progress: reportProgress(region, requestId, 100) }
    }
    requestProgress.delete(region)
    return { refreshing: false, progress: 100 }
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
        progress: activeRequests.get(event.region)?.has(event.requestId)
          ? reportProgress(event.region, event.requestId, event.progress)
          : event.progress,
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
      activeRequests.get(event.region)?.get(event.requestId)?.resolve()
      patchQueueItem(event.requestId, {
        status: "done",
        phase: "ready",
        progress: 100,
        cacheHit: event.cacheHit,
      })
      const state = regionStates.value[event.region]
      updateRegionState(event.region, {
        status: "ready",
        phase: "ready",
        ...endRequest(event.region, event.requestId),
        masterDisplayVersion: event.displayVersion,
        masterFetchVersion: event.fetchVersion,
        masterLocalVersion: formatSekaiMasterVersionLabel(event.region, event.dataVersion ?? event.displayVersion, event.cdnVersion),
        masterRemoteVersion: formatSekaiMasterVersionLabel(event.region, event.dataVersion ?? event.displayVersion, event.cdnVersion),
        // An answer can be older than what another request has stored meanwhile.
        musicMetasUpdatedAt: event.musicMetasChecked
          ? event.musicMetasUpdatedAt
          : Math.max(event.musicMetasUpdatedAt ?? 0, state.musicMetasUpdatedAt ?? 0) || null,
        files: event.fetchVersion === state.masterFetchVersion ? mergeFileLists(state.files, event.files) : event.files,
        error: null,
        checkedAt: Date.now(),
        updatedAt: event.updatedAt,
      })
      return
    }

    if (event.type === "cleared") {
      void markMasterVersionInUse(event.region, null)
      remoteVerifications.delete(event.region)
      patchQueueItem(event.requestId, {
        status: "done",
        phase: "ready",
        progress: 100,
      })
      updateRegionState(event.region, createRegionState(event.region))
      return
    }

    activeRequests.get(event.region)?.get(event.requestId)?.reject(new Error(event.message))
    patchQueueItem(event.requestId, {
      status: "error",
      error: event.message,
    })
    const ended = endRequest(event.region, event.requestId)
    // A failed refresh must not take previously cached data out of service:
    // when the region still has a usable cache, stay "ready" so consumers
    // (e.g. deck recommend) keep working offline from IndexedDB.
    const hasCache = Boolean(regionStates.value[event.region].masterFetchVersion)
    updateRegionState(event.region, {
      status: hasCache ? "ready" : "error",
      phase: null,
      refreshing: ended.refreshing,
      progress: ended.refreshing ? ended.progress : 0,
      error: event.message,
      checkedAt: Date.now(),
    })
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

  function trimQueue() {
    const maxItems = 20
    if (queue.value.length > maxItems) {
      queue.value.splice(maxItems)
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
