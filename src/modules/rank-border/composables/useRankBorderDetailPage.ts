import { computed, onBeforeUnmount, shallowRef, watch, type ComputedRef, type Ref } from "vue"
import { TranslatedError } from "@/lib/translated-error"
import { describeErrorCause } from "@/lib/error-utils"
import { waitForSession } from "@/core/session/bootstrap"
import { translate } from "@/shared/i18n"
import { useUserStore } from "@/shared/stores/user"
import {
  fetchRankBorderOverview,
  fetchRankBorderPrivateWebUserDetailV2,
  fetchRankBorderWebRankDetailV2,
  fetchRankBorderWebUserDetailV2,
  isRankBorderTrackerNotFoundError,
  subscribeRankBorderRealtime,
  type RankBorderRealtimeSubscription,
  type RankBorderTrackerScope,
} from "../api/rank-border"
import {
  normalizeRankBorderTraceTimeline,
  type RankBorderLine,
  type RankBorderLatest,
  type RankBorderOverview,
  type RankBorderTracePoint,
  type RankBorderUserProfile,
  type RankBorderWebRankDetail,
  type RankBorderWebUserDetail,
} from "../lib/rank-border"
import type { RankBorderDetailParams, RankBorderDetailTargetInput } from "../lib/detail-link"
import {
  isSelfComparisonTarget,
  resolveComparisonSelfIdentity,
  type ComparisonTargetKind,
} from "../lib/comparison-target"
import { PERSONAL_COLLECTION_LIMIT, TRACE_PAGE_LIMIT } from "../lib/rank-border-constants"
import { createRealtimeRefreshGate, isDocumentHidden, jitterReconnectDelay } from "../lib/realtime-refresh"
import { describeTrackerError } from "../lib/tracker-error"

export type DetailComparisonKind = "rank" | "line" | "user"

export type DetailPageComparison = {
  /** True when the last incremental refresh failed (the trace shown is stale). */
  stale?: boolean
  id: string
  kind: DetailComparisonKind
  query: string
  /** Resolved display label (#5 for a seat / T500 / player name). */
  label: string
  trace: RankBorderTracePoint[]
  current: RankBorderLatest | null
  loading: boolean
  error: boolean
}

export type AddComparisonResult = "added" | "duplicate" | "limit" | "invalid" | "self"

export const DETAIL_COMPARISON_LIMIT = 3

type DetailTargetCacheEntry = {
  current: RankBorderLatest | null
  previous: RankBorderLatest | null
  next: RankBorderLatest | null
  playerTrace: RankBorderTracePoint[]
  borderTrace: RankBorderTracePoint[]
  notRanked: boolean
  profile: RankBorderUserProfile | null
  cachedAt: number
  trackedUserId: string | null
}

const DETAIL_CACHE_LIMIT = 8
const OVERVIEW_CACHE_TTL_MS = 60_000
const REALTIME_RECONNECT_MIN_MS = 1_000
const REALTIME_RECONNECT_MAX_MS = 30_000
/** Comparison traces follow pushes at most this often; the target follows every push. */
const COMPARISON_PUSH_REFRESH_MS = 10_000
/** Signed-out visitors have no socket: poll (ETag-revalidated) this often. */
const SIGNED_OUT_POLL_MS = 10_000

// Module-level caches survive navigation, so list -> detail -> back -> detail
// repaints instantly from memory and only the missing tail is fetched.
const detailTargetCache = new Map<string, DetailTargetCacheEntry>()
const overviewCache = new Map<string, { cachedAt: number; overview: RankBorderOverview }>()

/**
 * A cursor poll asks only for rows newer than the cursor. Trackers up to
 * 4.1.0 answer "nothing newer" with 404; that is an empty increment, not a
 * missing target. Resolves to null in that case.
 */
async function withoutCursorNotFound<T>(incremental: boolean, request: () => Promise<T>): Promise<T | null> {
  try {
    return await request()
  } catch (error) {
    if (incremental && isRankBorderTrackerNotFoundError(error)) {
      return null
    }
    throw error
  }
}

/**
 * Data orchestration for the standalone detail page: loads the target's
 * current state and full trace(s) with module-memory caching + cursor-based
 * incremental refresh, manages up to DETAIL_COMPARISON_LIMIT comparison
 * targets, and reacts to realtime pushes only when the pushed capture
 * timestamp is actually newer than the locally known data.
 */
export function useRankBorderDetailPage(
  params: ComputedRef<RankBorderDetailParams | null>,
  trackerEndpoint: Ref<string>,
) {
  const userStore = useUserStore()

  const loading = shallowRef(false)
  /** `"not_found"`, or the user-language text of the last target failure. */
  const error = shallowRef<string | null>(null)
  /** Raw backend text behind a non-not-found `error`, for a muted detail line. */
  const errorDetail = shallowRef<string | null>(null)
  const current = shallowRef<RankBorderLatest | null>(null)
  const previous = shallowRef<RankBorderLatest | null>(null)
  const next = shallowRef<RankBorderLatest | null>(null)
  const playerTrace = shallowRef<RankBorderTracePoint[]>([])
  const borderTrace = shallowRef<RankBorderTracePoint[]>([])
  /** The followed player was tracked in this event but no longer holds a tracked rank. */
  const notRanked = shallowRef(false)
  const profile = shallowRef<RankBorderUserProfile | null>(null)
  const traceSource = shallowRef<"player" | "border">("player")
  /** A rank seat's own trace is being fetched for the border view. */
  const borderTraceLoading = shallowRef(false)
  const comparisons = shallowRef<DetailPageComparison[]>([])
  const overview = shallowRef<RankBorderOverview | null>(null)

  // Sparse border lines have adjacent tracked tiers, not rank +/- 1 players.
  // Use the same overview points as the leaderboard's inline quick facts.
  const lineNeighbours = computed(() => {
    const target = params.value?.target
    let previous: RankBorderLine | null = null
    let next: RankBorderLine | null = null
    if (target?.kind === "line" && overview.value) {
      const points = [
        ...overview.value.topRankings,
        ...overview.value.borderLines.filter((line) => line.rank > PERSONAL_COLLECTION_LIMIT),
      ]
      for (const point of points) {
        if (point.rank < target.rank && (!previous || point.rank > previous.rank)) previous = point
        if (point.rank > target.rank && (!next || point.rank < next.rank)) next = point
      }
    }
    return { previous, next }
  })
  const displayedPrevious = computed(() => params.value?.target.kind === "line" ? lineNeighbours.value.previous : previous.value)
  const displayedNext = computed(() => params.value?.target.kind === "line" ? lineNeighbours.value.next : next.value)

  let trackedUserId: string | null = null
  let requestToken = 0
  let realtimeSubscription: RankBorderRealtimeSubscription | null = null
  let realtimeKey = ""
  let realtimeReconnectTimer: ReturnType<typeof setTimeout> | null = null
  let realtimeReconnectDelayMs = REALTIME_RECONNECT_MIN_MS
  let comparisonsRefreshedAt = 0
  let pollTimer: ReturnType<typeof setTimeout> | null = null
  // Aborts the requests of superseded loads; the tokens below drop their results.
  let targetController: AbortController | null = null
  let overviewController: AbortController | null = null
  let comparisonGeneration = 0

  /** Non-fatal problems: the page keeps its last data and offers a retry. */
  const overviewError = shallowRef<string | null>(null)
  const realtimeError = shallowRef(false)

  // Realtime refreshes run one at a time: pushes that land mid-refresh fold
  // into one follow-up, and hidden tabs wait for visibility to catch up.
  const realtimeRefresh = createRealtimeRefreshGate({
    run: (version) => refreshForPush(version),
    onIdle: schedulePoll,
  })

  const scope = computed<RankBorderTrackerScope | null>(() => {
    const value = params.value
    // Chapter mode without a chapter waits until the view resolves one.
    if (!value || (value.mode === "world_bloom" && !value.worldBloomCharacterId)) {
      return null
    }
    return {
      endpoint: trackerEndpoint.value,
      region: value.region,
      eventId: value.eventId,
      mode: value.mode,
      worldBloomCharacterId: value.worldBloomCharacterId,
      playbackAt: null,
      useWebSocket: false,
    }
  })

  const hasPlayerTrace = computed(() => playerTrace.value.length >= 2)
  const hasBorderTrace = computed(() => borderTrace.value.length >= 2)
  const activeTrace = computed(() =>
    traceSource.value === "border" && hasBorderTrace.value ? borderTrace.value : playerTrace.value,
  )
  /** Rank seats switch between the occupant's history and the seat's own. */
  const canSwitchTraceSource = computed(() =>
    params.value?.target.kind === "rank" && (hasPlayerTrace.value || hasBorderTrace.value),
  )

  const latestKnownTimestamp = computed(() => {
    const candidates = [
      current.value?.timestamp,
      playerTrace.value[playerTrace.value.length - 1]?.timestamp,
      borderTrace.value[borderTrace.value.length - 1]?.timestamp,
    ].filter((timestamp): timestamp is number => typeof timestamp === "number")
    return candidates.length > 0 ? Math.max(...candidates) : null
  })

  watch(
    () => [
      scope.value,
      params.value?.target,
      params.value?.target.kind === "user" && params.value.target.own
        ? `${userStore.sessionStatus}:${userStore.kratosIdentityId ?? ""}`
        : null,
    ] as const,
    () => {
      void loadTarget({ hydrateFromCache: true })
      void loadOverview()
      resetRealtime()
      schedulePoll()
    },
    { immediate: true },
  )

  // The page can open before the session is known, which decides between the
  // socket and the poll.
  watch(() => userStore.isLoggedIn, () => {
    resetRealtime()
    schedulePoll()
  })

  // The growth part follows the interval; the target itself does not.
  watch(() => params.value?.intervalSeconds, (value, previousValue) => {
    if (value != null && previousValue != null && value !== previousValue) {
      void loadOverview()
    }
  })

  if (typeof document !== "undefined") {
    document.addEventListener("visibilitychange", handleVisibilityChange)
  }

  onBeforeUnmount(() => {
    if (typeof document !== "undefined") {
      document.removeEventListener("visibilitychange", handleVisibilityChange)
    }
    stopRealtime()
    stopPoll()
    targetController?.abort()
    overviewController?.abort()
  })

  /**
   * Signed-out visitors cannot subscribe (the socket ticket needs a session),
   * so the page polls; each request revalidates with the ETag.
   */
  function schedulePoll() {
    stopPoll()
    if (!params.value || userStore.isLoggedIn) {
      return
    }
    pollTimer = setTimeout(() => {
      pollTimer = null
      if (isDocumentHidden()) {
        return
      }
      void realtimeRefresh.request("realtime")
    }, SIGNED_OUT_POLL_MS)
  }

  function stopPoll() {
    if (pollTimer) {
      clearTimeout(pollTimer)
      pollTimer = null
    }
  }

  function handleVisibilityChange() {
    if (isDocumentHidden()) {
      return
    }
    if (!realtimeKey) {
      if (params.value && !userStore.isLoggedIn) {
        void realtimeRefresh.request("realtime")
      }
      return
    }
    if (!realtimeSubscription && realtimeReconnectTimer) {
      clearTimeout(realtimeReconnectTimer)
      realtimeReconnectTimer = null
      realtimeKey = ""
      resetRealtime()
    }
    void realtimeRefresh.resume()
  }

  function targetCacheKey(): string | null {
    const activeScope = scope.value
    const target = params.value?.target
    if (!activeScope || !target) {
      return null
    }
    const targetId = target.kind === "user" ? `user:${target.userId}:${target.own ? 1 : 0}` : `${target.kind}:${target.rank}`
    return [
      activeScope.endpoint,
      activeScope.region,
      activeScope.eventId,
      activeScope.mode,
      activeScope.worldBloomCharacterId ?? "",
      targetId,
    ].join("|")
  }

  function writeTargetCache() {
    const key = targetCacheKey()
    if (!key || (!current.value && playerTrace.value.length === 0 && borderTrace.value.length === 0)) {
      return
    }
    detailTargetCache.delete(key)
    detailTargetCache.set(key, {
      current: current.value,
      previous: previous.value,
      next: next.value,
      playerTrace: playerTrace.value,
      borderTrace: borderTrace.value,
      notRanked: notRanked.value,
      profile: profile.value,
      cachedAt: Date.now(),
      trackedUserId,
    })
    while (detailTargetCache.size > DETAIL_CACHE_LIMIT) {
      const oldestKey = detailTargetCache.keys().next().value
      if (oldestKey == null) {
        break
      }
      detailTargetCache.delete(oldestKey)
    }
  }

  /** Merge freshly fetched points after the known tail, keeping the timeline sorted. */
  function appendTrace(existing: RankBorderTracePoint[], incoming: RankBorderTracePoint[]): RankBorderTracePoint[] {
    if (incoming.length === 0) {
      return existing
    }
    const lastTimestamp = existing[existing.length - 1]?.timestamp ?? 0
    const fresh = incoming.filter((point) => point.timestamp > lastTimestamp)
    if (fresh.length === 0) {
      return existing
    }
    return normalizeRankBorderTraceTimeline([...existing, ...fresh])
  }

  function clearTargetState() {
    trackedUserId = null
    traceSource.value = params.value?.target.kind === "line" ? "border" : "player"
    current.value = null
    previous.value = null
    next.value = null
    playerTrace.value = []
    borderTrace.value = []
    notRanked.value = false
    profile.value = null
  }

  /** Current state of the followed player; a not-ranked answer clears it. */
  function applyUserDetail(detail: RankBorderWebUserDetail) {
    notRanked.value = !detail.ranked
    profile.value = detail.profile ?? profile.value
    if (!detail.ranked) {
      current.value = null
      previous.value = null
      next.value = null
      return
    }
    current.value = detail.current ?? current.value
    previous.value = detail.previous ?? previous.value
    next.value = detail.next ?? next.value
  }

  function resolveCachedTraceSource(target: RankBorderDetailTargetInput): "player" | "border" {
    if (target.kind === "line") {
      return "border"
    }
    // The seat trace loads on demand, so a border view is kept even when the
    // cached entry never fetched it: the follow-up load requests it.
    return target.kind === "rank" && traceSource.value === "border" ? "border" : "player"
  }

  /** Repaints from module memory; false (and a cleared page) when nothing is cached. */
  function hydrateTargetFromCache(target: RankBorderDetailTargetInput, cacheKey: string | null): boolean {
    const cached = cacheKey ? detailTargetCache.get(cacheKey) : undefined
    if (!cached) {
      clearTargetState()
      return false
    }
    trackedUserId = cached.trackedUserId
    current.value = cached.current
    previous.value = cached.previous
    next.value = cached.next
    playerTrace.value = cached.playerTrace
    borderTrace.value = cached.borderTrace
    notRanked.value = cached.notRanked
    profile.value = cached.profile
    traceSource.value = resolveCachedTraceSource(target)
    return true
  }

  function settleTargetLoad() {
    errorDetail.value = null
    if (!current.value && playerTrace.value.length === 0 && borderTrace.value.length === 0) {
      error.value = "not_found"
      return
    }
    error.value = null
    writeTargetCache()
  }

  function failTargetLoad(loadError: unknown, silent: boolean) {
    if (!silent) {
      current.value = null
      playerTrace.value = []
      borderTrace.value = []
    }
    const notFound = loadError instanceof Error && "status" in loadError && loadError.status === 404
    if (notFound) {
      error.value = "not_found"
      errorDetail.value = null
      return
    }
    // Tracker errors carry raw English text: keep the localized hint as
    // the headline and show that text as the detail line.
    const described = describeTrackerError(loadError, translate("rankBorder.result.loadErrorHint"))
    error.value = described.message
    errorDetail.value = described.detail ?? null
  }

  async function loadTarget(options: { hydrateFromCache?: boolean; silent?: boolean; version?: number | null } = {}) {
    const target = params.value?.target
    const token = ++requestToken
    targetController?.abort()
    const controller = new AbortController()
    targetController = controller
    const activeScope = scope.value
      ? { ...scope.value, version: options.version ?? null, signal: controller.signal }
      : null
    if (!activeScope || !target) {
      current.value = null
      playerTrace.value = []
      borderTrace.value = []
      return
    }

    const hydrated = options.hydrateFromCache === true && hydrateTargetFromCache(target, targetCacheKey())
    // A superseded seat fetch must not leave the indicator on; this load owns it now.
    borderTraceLoading.value = false
    const silent = options.silent ?? hydrated
    const incremental = hydrated || (options.silent === true && playerTrace.value.length + borderTrace.value.length > 0)
    if (!silent) {
      loading.value = true
      error.value = null
    }
    try {
      await (target.kind === "user"
        ? loadUserTarget(activeScope, target, token, incremental)
        : loadRankTarget(activeScope, target, token, incremental))
      if (token === requestToken) {
        settleTargetLoad()
      }
    } catch (loadError) {
      if (token === requestToken && !controller.signal.aborted) {
        failTargetLoad(loadError, silent)
      }
    } finally {
      if (token === requestToken && !silent) {
        loading.value = false
      }
    }
  }

  async function loadUserTarget(
    activeScope: RankBorderTrackerScope,
    target: Extract<RankBorderDetailTargetInput, { kind: "user" }>,
    token: number,
    incremental: boolean,
  ) {
    if (target.own && !userStore.isLoggedIn) {
      if (userStore.isSessionPending) {
        await waitForSession()
        // The watch on the session loads the target again.
        if (!userStore.isSessionPending) {
          return
        }
      }
      throw new TranslatedError(translate("rankBorder.result.privateLookupLoginRequired"))
    }
    const cursor = incremental
      ? playerTrace.value[playerTrace.value.length - 1]?.timestamp ?? null
      : null
    const request = {
      ...activeScope,
      userId: target.userId,
      includeTrace: true,
      includeProfile: !incremental,
      cursor,
      fetchAllTrace: cursor == null,
      limit: TRACE_PAGE_LIMIT,
    }
    // Own-account reads go over the socket. Trackers that predate the private
    // cursor answer it with the whole history; appendTrace keeps only the rows
    // newer than the known tail either way.
    const detail = await withoutCursorNotFound(cursor != null, () => target.own
      ? fetchRankBorderPrivateWebUserDetailV2({ ...request, ownerId: userStore.kratosIdentityId, useWebSocket: true })
      : fetchRankBorderWebUserDetailV2(request))
    if (token !== requestToken || !detail) {
      return
    }
    applyUserDetail(detail)
    playerTrace.value = cursor == null
      ? normalizeRankBorderTraceTimeline(detail.playerTrace)
      : appendTrace(playerTrace.value, detail.playerTrace)
    borderTrace.value = []
    traceSource.value = "player"
  }

  /**
   * Rank seats show the occupant's own history first; the seat's trace is
   * requested once the border view asks for it and kept current from then on.
   */
  function wantsBorderTrace(target: Extract<RankBorderDetailTargetInput, { kind: "rank" | "line" }>): boolean {
    return target.kind === "line" || traceSource.value === "border" || borderTrace.value.length > 0
  }

  async function loadRankTarget(
    activeScope: RankBorderTrackerScope,
    target: Extract<RankBorderDetailTargetInput, { kind: "rank" | "line" }>,
    token: number,
    incremental: boolean,
  ) {
    const playerCursor = playerTrace.value[playerTrace.value.length - 1]?.timestamp ?? null
    const borderCursor = borderTrace.value[borderTrace.value.length - 1]?.timestamp ?? null
    const includeBorderTrace = wantsBorderTrace(target)
    const borderIncremental = incremental && borderCursor != null
    const playerIncremental = incremental && playerCursor != null
    // Following a resolved player without the seat trace needs no seat read.
    const needsRankDetail = includeBorderTrace || trackedUserId == null

    // The player's history is fetched by stable ID as soon as the seat holder
    // is known: on the first seat page, while the seat trace may still page.
    // Initialised through `as` so TS keeps the declared type: it is assigned in
    // the closure below, which control-flow narrowing does not see.
    let playerLoad = null as Promise<RankBorderWebUserDetail | null> | null
    const resolveSeatHolder = (seat: RankBorderWebRankDetail | null) => {
      trackedUserId ??= target.kind === "rank" ? seat?.current?.userId ?? null : null
      const userId = trackedUserId
      if (playerLoad || !userId) {
        return
      }
      playerLoad = withoutCursorNotFound(playerIncremental, () => fetchRankBorderWebUserDetailV2({
        ...activeScope,
        userId,
        includeTrace: true,
        includeProfile: !incremental,
        cursor: incremental ? playerCursor : null,
        fetchAllTrace: !incremental,
        limit: TRACE_PAGE_LIMIT,
      }))
      // Awaited below; until then a rejection must not count as unhandled.
      playerLoad.catch(() => {})
    }

    const fullBorderLoad = target.kind === "rank" && includeBorderTrace && !borderIncremental
    if (fullBorderLoad) {
      borderTraceLoading.value = true
    }
    let detail: RankBorderWebRankDetail | null
    try {
      detail = needsRankDetail
        ? await withoutCursorNotFound(borderIncremental, () => fetchRankBorderWebRankDetailV2({
            ...activeScope,
            rank: target.rank,
            includeTrace: includeBorderTrace,
            includePlayerTrace: false,
            cursor: borderIncremental ? borderCursor : null,
            fetchAllTrace: includeBorderTrace && !borderIncremental,
            limit: TRACE_PAGE_LIMIT,
            onFirstPage: resolveSeatHolder,
          }))
        : null
    } finally {
      if (fullBorderLoad && token === requestToken) {
        borderTraceLoading.value = false
      }
    }
    if (token !== requestToken) {
      return
    }
    // The border series keeps following the originally selected rank; the
    // player series follows whoever held it when the page was opened.
    resolveSeatHolder(detail)
    const playerDetail = playerLoad ? await playerLoad : null
    if (token !== requestToken) {
      return
    }
    // A poll with nothing newer (null) keeps what is shown; the followed
    // player never falls back to whoever holds the seat now.
    const followsPlayer = target.kind === "rank" && traceSource.value === "player" && trackedUserId != null
    if (followsPlayer) {
      if (playerDetail) {
        notRanked.value = !playerDetail.ranked
        profile.value = playerDetail.profile ?? profile.value
        current.value = playerDetail.current
        previous.value = playerDetail.previous
        next.value = playerDetail.next
      }
    } else if (detail) {
      notRanked.value = false
      current.value = detail.current ?? null
      previous.value = detail.previous ?? null
      next.value = detail.next ?? null
    }
    if (playerDetail) {
      playerTrace.value = playerIncremental
        ? appendTrace(playerTrace.value, playerDetail.playerTrace)
        : normalizeRankBorderTraceTimeline(playerDetail.playerTrace)
    }
    if (detail) {
      borderTrace.value = borderIncremental
        ? appendTrace(borderTrace.value, detail.rankTrace)
        : normalizeRankBorderTraceTimeline(detail.rankTrace)
    }
  }

  // --- Overview (comparison picker + shared context) ---------------------------

  function overviewCacheKey(): string | null {
    const activeScope = scope.value
    if (!activeScope) {
      return null
    }
    return [
      activeScope.endpoint,
      activeScope.region,
      activeScope.eventId,
      activeScope.mode,
      activeScope.worldBloomCharacterId ?? "",
      // The growth part is per interval, so each interval caches on its own.
      params.value?.intervalSeconds ?? "",
    ].join("|")
  }

  async function loadOverview(force = false, version: number | null = null) {
    const activeScope = scope.value
    const value = params.value
    const key = overviewCacheKey()
    if (!activeScope || !value || !key) {
      overview.value = null
      return
    }

    const cached = overviewCache.get(key)
    overview.value = cached?.overview ?? null
    if (cached) {
      overview.value = cached.overview
      if (!force && Date.now() - cached.cachedAt < OVERVIEW_CACHE_TTL_MS) {
        return
      }
    }

    overviewController?.abort()
    const controller = new AbortController()
    overviewController = controller
    try {
      const data = await fetchRankBorderOverview({
        ...activeScope,
        signal: controller.signal,
        intervalSeconds: value.intervalSeconds,
        version,
        // Neighbour lines, key lines and the comparison picker read the
        // rankings; the growth part gives each of them a pace, which is what
        // turns a gap into a catch-up estimate.
        parts: ["top100", "borders", "growths"],
      })
      if (overviewCacheKey() !== key || controller.signal.aborted) {
        return
      }
      overviewError.value = null
      overview.value = data
      overviewCache.set(key, { cachedAt: Date.now(), overview: data })
      while (overviewCache.size > 4) {
        const oldestKey = overviewCache.keys().next().value
        if (oldestKey == null) {
          break
        }
        overviewCache.delete(oldestKey)
      }
    } catch (loadError) {
      if (overviewCacheKey() !== key || controller.signal.aborted) {
        return
      }
      console.error("[rank-border] overview load failed", loadError)
      overviewError.value = describeErrorCause(loadError)
    }
  }

  function setTraceSource(source: "player" | "border") {
    traceSource.value = source
    void loadTarget({ silent: true })
  }

  // --- Comparisons -------------------------------------------------------------

  const selfIdentity = computed(() => resolveComparisonSelfIdentity(params.value?.target, current.value))

  /** True when the target is the page's own seat / line / player. */
  function isSelfComparison(kind: ComparisonTargetKind, query: string): boolean {
    return isSelfComparisonTarget(selfIdentity.value, kind, query)
  }

  function addComparisonTarget(kind: DetailComparisonKind, query: string, label: string): AddComparisonResult {
    const normalized = query.trim()
    if (!normalized) {
      return "invalid"
    }
    if (isSelfComparison(kind, normalized)) {
      return "self"
    }

    const id = `${kind}:${normalized}`
    if (comparisons.value.some((item) => item.id === id)) {
      return "duplicate"
    }
    if (comparisons.value.length >= DETAIL_COMPARISON_LIMIT) {
      return "limit"
    }

    const comparison: DetailPageComparison = {
      id,
      kind,
      query: normalized,
      label,
      trace: [],
      current: null,
      loading: true,
      error: false,
    }
    comparisons.value = [...comparisons.value, comparison]
    void loadComparison(comparison.id, false)
    return "added"
  }

  function addComparisonPlayer(input: string): AddComparisonResult {
    const userId = input.trim()
    return addComparisonTarget("user", userId, userId)
  }

  function removeComparison(id: string) {
    comparisons.value = comparisons.value.filter((item) => item.id !== id)
  }

  async function loadComparison(id: string, incremental: boolean, version: number | null = null) {
    const activeScope = scope.value ? { ...scope.value, version } : null
    const entry = comparisons.value.find((item) => item.id === id)
    if (!activeScope || !entry) {
      return
    }
    const generation = comparisonGeneration

    const cursor = incremental
      ? entry.trace[entry.trace.length - 1]?.timestamp ?? null
      : null
    if (!incremental) {
      patchComparison(id, { loading: true, error: false })
    }
    try {
      if (entry.kind === "user") {
        const detail = await withoutCursorNotFound(cursor != null, () => fetchRankBorderWebUserDetailV2({
          ...activeScope,
          userId: entry.query,
          includeTrace: true,
          includeProfile: cursor == null,
          cursor,
          fetchAllTrace: cursor == null,
          limit: TRACE_PAGE_LIMIT,
        }))
        if (!detail) {
          patchComparison(id, { stale: false }, generation)
          return
        }
        const nextTrace = cursor == null
          ? normalizeRankBorderTraceTimeline(detail.playerTrace)
          : appendTrace(entry.trace, detail.playerTrace)
        patchComparison(id, {
          trace: nextTrace,
          current: detail.ranked ? detail.current ?? entry.current : null,
          label: detail.current?.name ?? detail.profile?.name ?? entry.label,
          loading: false,
          error: nextTrace.length === 0,
          stale: false,
        }, generation)
      } else {
        const rank = Number(entry.query)
        // Seat and line comparisons draw the seat's series, whoever holds it.
        const detail = await withoutCursorNotFound(cursor != null, () => fetchRankBorderWebRankDetailV2({
          ...activeScope,
          rank,
          includeTrace: true,
          includePlayerTrace: false,
          cursor,
          fetchAllTrace: cursor == null,
          limit: TRACE_PAGE_LIMIT,
        }))
        if (!detail) {
          patchComparison(id, { stale: false }, generation)
          return
        }
        const nextTrace = cursor == null
          ? normalizeRankBorderTraceTimeline(detail.rankTrace)
          : appendTrace(entry.trace, detail.rankTrace)
        patchComparison(id, {
          trace: nextTrace,
          current: detail.current ?? entry.current,
          loading: false,
          error: nextTrace.length === 0,
          stale: false,
        }, generation)
      }
    } catch (loadError) {
      if (generation !== comparisonGeneration) {
        return
      }
      console.error(`[rank-border] comparison ${id} load failed`, loadError)
      patchComparison(id, incremental ? { stale: true } : { loading: false, error: true }, generation)
    }
  }

  /** Results of a load started before the last scope change are dropped. */
  function patchComparison(id: string, patch: Partial<DetailPageComparison>, generation = comparisonGeneration) {
    if (generation !== comparisonGeneration) {
      return
    }
    comparisons.value = comparisons.value.map((item) =>
      item.id === id ? { ...item, ...patch } : item,
    )
  }

  /** Manual refresh: the target, the overview and every comparison. */
  async function refresh(silent = true) {
    await Promise.all([loadTarget({ silent }), loadOverview(true)])
    comparisonsRefreshedAt = Date.now()
    await Promise.all(comparisons.value.map((entry) => loadComparison(entry.id, silent && entry.trace.length > 0)))
  }

  /**
   * Push-driven refresh for `version`: the target always (incrementally, on
   * the versioned GET), the overview only when the page shows its neighbour
   * lines (other readers use the TTL cache), comparisons at most every
   * COMPARISON_PUSH_REFRESH_MS.
   */
  async function refreshForPush(version: number | null) {
    const tasks: Promise<unknown>[] = [loadTarget({ silent: true, version })]
    if (params.value?.target.kind === "line") {
      tasks.push(loadOverview(true, version))
    } else {
      tasks.push(loadOverview(false, version))
    }
    if (Date.now() - comparisonsRefreshedAt >= COMPARISON_PUSH_REFRESH_MS) {
      comparisonsRefreshedAt = Date.now()
      for (const entry of comparisons.value) {
        tasks.push(loadComparison(entry.id, entry.trace.length > 0, version))
      }
    }
    await Promise.all(tasks)
  }

  /** Retry whatever failed: the overview, stale/failed comparisons, the socket. */
  function retryIssues() {
    if (overviewError.value) {
      void loadOverview(true)
    }
    for (const entry of comparisons.value) {
      if (entry.error || entry.stale) {
        void loadComparison(entry.id, entry.stale === true && entry.trace.length > 0)
      }
    }
    if (realtimeError.value && realtimeKey) {
      if (realtimeReconnectTimer) {
        clearTimeout(realtimeReconnectTimer)
        realtimeReconnectTimer = null
      }
      realtimeKey = ""
      resetRealtime()
    }
  }

  const issues = computed(() => ({
    overview: overviewError.value != null,
    comparisons: comparisons.value.filter((entry) => !entry.loading && (entry.error || entry.stale)).map((entry) => entry.label),
    realtime: realtimeError.value,
  }))
  const hasIssues = computed(() => issues.value.overview || issues.value.comparisons.length > 0 || issues.value.realtime)

  // Comparison traces belong to the scope: a scope change drops in-flight
  // results and reloads them fully.
  watch(scope, () => {
    comparisonGeneration += 1
    overviewError.value = null
    for (const entry of comparisons.value) {
      void loadComparison(entry.id, false)
    }
  })

  // --- Realtime ----------------------------------------------------------------

  function resetRealtime() {
    const value = params.value
    if (!value || !userStore.isLoggedIn) {
      stopRealtime()
      return
    }

    const key = `${trackerEndpoint.value}:${value.region}:${value.eventId}`
    if (realtimeSubscription && realtimeKey === key) {
      return
    }

    const reconnecting = realtimeKey === key && realtimeReconnectTimer == null && realtimeReconnectDelayMs > REALTIME_RECONNECT_MIN_MS
    stopRealtime({ keepBackoff: reconnecting })
    realtimeKey = key
    let subscription: RankBorderRealtimeSubscription | null = null
    void subscribeRankBorderRealtime({
      endpoint: trackerEndpoint.value,
      region: value.region,
      eventId: value.eventId,
    }, (event) => {
      if (realtimeKey !== key) {
        return
      }
      if (event.type === "state") {
        // A closed socket forgets its subscriptions: subscribe again.
        if (event.state === "closed" && subscription && realtimeSubscription === subscription) {
          realtimeError.value = true
          scheduleRealtimeReconnect(key)
        }
        return
      }
      if (event.type !== "updated" || event.server !== value.region || event.eventId !== value.eventId) {
        return
      }

      // The push carries the tracker's capture timestamp: only pull when it is
      // actually ahead of what this page already holds.
      const known = latestKnownTimestamp.value
      if (event.timestamp != null && known != null && event.timestamp <= known) {
        return
      }
      realtimeRefresh.notify(event.version)
    })
      .then((created) => {
        if (realtimeKey !== key) {
          created.unsubscribe()
          return
        }
        subscription = created
        realtimeSubscription = created
        realtimeError.value = false
        if (reconnecting) {
          // Pushes sent while the socket was down are lost: catch up once.
          realtimeReconnectDelayMs = REALTIME_RECONNECT_MIN_MS
          void realtimeRefresh.request("realtime")
        }
      })
      .catch((subscribeError) => {
        if (realtimeKey === key) {
          console.error("[rank-border] realtime subscription failed", subscribeError)
          realtimeError.value = true
          scheduleRealtimeReconnect(key)
        }
      })
  }

  function scheduleRealtimeReconnect(key: string) {
    realtimeSubscription?.unsubscribe()
    realtimeSubscription = null
    realtimeRefresh.resetVersion()
    if (realtimeReconnectTimer) {
      clearTimeout(realtimeReconnectTimer)
    }
    const delay = jitterReconnectDelay(realtimeReconnectDelayMs)
    realtimeReconnectDelayMs = Math.min(REALTIME_RECONNECT_MAX_MS, realtimeReconnectDelayMs * 2)
    realtimeReconnectTimer = setTimeout(() => {
      realtimeReconnectTimer = null
      if (realtimeKey === key) {
        resetRealtime()
      }
    }, delay)
  }

  function stopRealtime(options: { keepBackoff?: boolean } = {}) {
    if (!options.keepBackoff) {
      realtimeError.value = false
    }
    realtimeSubscription?.unsubscribe()
    realtimeSubscription = null
    realtimeKey = ""
    if (realtimeReconnectTimer) {
      clearTimeout(realtimeReconnectTimer)
      realtimeReconnectTimer = null
    }
    if (!options.keepBackoff) {
      realtimeReconnectDelayMs = REALTIME_RECONNECT_MIN_MS
    }
    realtimeRefresh.resetVersion()
  }

  return {
    loading,
    error,
    errorDetail,
    current,
    notRanked,
    profile,
    previous: displayedPrevious,
    next: displayedNext,
    playerTrace,
    borderTrace,
    hasPlayerTrace,
    hasBorderTrace,
    activeTrace,
    traceSource,
    canSwitchTraceSource,
    borderTraceLoading,
    setTraceSource,
    overview,
    comparisons,
    issues,
    hasIssues,
    retryIssues,
    /** Push-driven refresh (exposed for tests). */
    refreshForPush,
    isSelfComparison,
    addComparisonTarget,
    addComparisonPlayer,
    removeComparison,
    refresh,
  }
}
