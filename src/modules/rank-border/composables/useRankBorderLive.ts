import { computed, onScopeDispose, shallowRef, watch, type ComputedRef, type Ref } from "vue"
import { translate } from "@/shared/i18n"
import { useUserStore } from "@/shared/stores/user"
import type { SekaiRegion } from "@/types"
import { subscribeRankBorderRealtime, type RankBorderRealtimeTopic } from "../api/tracker-transport"
import { isLocalMockTrackerEndpoint } from "../api/tracker-url"
import type { RankBorderGrowth, RankBorderLatest, RankBorderMode } from "../lib/rank-border"
import {
  DEFAULT_TRACKER_ENDPOINT,
  MAX_LIVE_REFRESH_MS,
  MIN_LIVE_REFRESH_MS,
  NUMBER_FLASH_MS,
  TOP_100_DETAIL_CACHE_TTL_MS,
  TRACKER_UPDATE_INTERVAL_SECONDS,
} from "../lib/rank-border-constants"
import type { RankBorderLineRow, RankBorderSegmentRow } from "../lib/rank-border-types"
import { createRealtimeRefreshGate, isDocumentHidden } from "../lib/realtime-refresh"
import {
  applyTop100Overview,
  buildSegmentRows,
  buildTop100Rows,
  emptyTop100State,
  findLineChanges,
  mergeChanges,
  NO_CHANGES,
  restoreTop100State,
  type BorderLineState,
  type RankBorderChanges,
} from "../lib/top100-overview"
import { resolveTrackerFreshness } from "../lib/tracker-freshness"
import { createTrackerRealtime } from "../lib/tracker-realtime"
import { resolveTrackerStatus } from "../lib/tracker-status"
import { useRankBorderTracker } from "./useRankBorderTracker"

/**
 * LIVE DATA ENGINE for the rank-border view.
 *
 * Decides when to read the tracker: at once for a new scope, on every push
 * for signed-in people, on a timer for signed-out visitors (the socket's
 * ticket needs a session), and never again once the page is left. What an
 * overview does to the rows is worked out in `lib/top100-overview`.
 *
 * Perf contract (deliberate differences from the first implementation):
 * - No per-second clock: nothing here re-renders on wall-time alone. Relative
 *   times are rendered by leaf components subscribing to `useNowSecond`.
 * - Change flashes are one-shot: each refresh replaces the changed-rank sets
 *   once and a single timer clears them after the CSS animation finished, so
 *   one data refresh causes at most two list re-renders.
 * - The top-100 snapshot is cached in module memory (not sessionStorage), so
 *   returning to the page repaints instantly without JSON round-trips.
 */
export interface UseRankBorderLiveDeps {
  selectedRegion: Ref<SekaiRegion>
  mode: Ref<RankBorderMode>
  selectedEventIdNumber: ComputedRef<number>
  selectedWorldBloomCharacterIdNumber: ComputedRef<number>
  selectedIntervalSeconds: ComputedRef<number>
  playbackAt: Ref<number | null>
  /** Shared low-frequency clock (unix seconds) the freshness check reads. */
  nowSecond: Readonly<Ref<number>>
  /** Unix seconds the ranked activity ends; after that stale data is expected. */
  selectedActivityEndAt: ComputedRef<number | null>
}

type Top100MemoryCacheEntry = {
  cachedAt: number
  details: ReadonlyMap<number, RankBorderLatest>
}

const TOP_100_MEMORY_CACHE_LIMIT = 4
const top100MemoryCache = new Map<string, Top100MemoryCacheEntry>()

export function useRankBorderLive(deps: UseRankBorderLiveDeps, trackerEndpoint: string = DEFAULT_TRACKER_ENDPOINT) {
  const {
    selectedRegion,
    mode,
    selectedEventIdNumber,
    selectedWorldBloomCharacterIdNumber,
    selectedIntervalSeconds,
    playbackAt,
    nowSecond,
    selectedActivityEndAt,
  } = deps

  const userStore = useUserStore()
  const tracker = useRankBorderTracker()

  const liveRefreshing = shallowRef(false)
  /** The scope whose standings were last asked for to the end, whatever came of it. */
  const answeredScope = shallowRef<string | null>(null)
  const top100 = shallowRef(emptyTop100State())
  const changes = shallowRef<RankBorderChanges>(NO_CHANGES)

  let pollTimer: ReturnType<typeof setTimeout> | null = null
  let numberFlashTimer: ReturnType<typeof setTimeout> | null = null
  // Aborted when the scope (region/event/mode/chapter/replay) changes or the
  // page is left: that refresh then writes nothing, so the previous event's
  // data never flashes.
  let refreshController: AbortController | null = null

  // One refresh at a time; pushes that land mid-fetch collapse into a single
  // follow-up, and hidden tabs defer realtime refreshes until visible again.
  const refreshGate = createRealtimeRefreshGate({
    run: runRefresh,
    onIdle: schedulePoll,
  })
  const realtime = createTrackerRealtime({
    subscribe: subscribeRankBorderRealtime,
    onUpdated: (event) => refreshGate.notify(event.version),
    onReconnected: () => void refreshGate.resume(),
    onDisconnected: refreshGate.resetVersion,
  })

  const isPlaybackLive = computed(() => playbackAt.value == null)

  const canRefresh = computed(() =>
    selectedEventIdNumber.value > 0
    && (mode.value === "normal" || selectedWorldBloomCharacterIdNumber.value > 0),
  )

  /** The event whose pushes the page follows; null while it polls, replays or has nothing to show. */
  const realtimeTopic = computed<RankBorderRealtimeTopic | null>(() =>
    canRefresh.value && isPlaybackLive.value && userStore.isLoggedIn
      ? { endpoint: trackerEndpoint, region: selectedRegion.value, eventId: selectedEventIdNumber.value }
      : null,
  )

  const top100Details = computed(() => top100.value.details)
  const hasTop100Data = computed(() => top100Details.value.size > 0)
  /** Border-line growths, once they cover the window the page shows. */
  const lineGrowthByRank = computed<ReadonlyMap<number, RankBorderGrowth>>(() =>
    tracker.growthIntervalSeconds.value === selectedIntervalSeconds.value ? tracker.growthByRank.value : new Map(),
  )
  const top100Rows = computed<RankBorderLineRow[]>(() =>
    buildTop100Rows(top100.value, lineGrowthByRank.value, selectedIntervalSeconds.value, changes.value),
  )
  const segmentRows = computed<RankBorderSegmentRow[]>(() =>
    buildSegmentRows(tracker.lines.value, lineGrowthByRank.value, changes.value),
  )
  const hasSegmentData = computed(() => segmentRows.value.length > 0)
  /** Nothing to show because the first answer is still on its way, not because there is nothing. */
  const awaitingFirstAnswer = computed(() =>
    canRefresh.value
    && !hasTop100Data.value
    && !hasSegmentData.value
    && !tracker.error.value
    && answeredScope.value !== top100CacheKey(),
  )

  const latestTrackerTimestamp = computed(() => {
    const candidates = [
      tracker.status.value?.timestamp,
      ...tracker.lines.value.map((line) => line.timestamp),
      ...Array.from(top100Details.value.values()).map((line) => line.timestamp),
    ].filter((timestamp): timestamp is number => typeof timestamp === "number")
    return candidates.length > 0 ? Math.max(...candidates) : null
  })

  const trackerFreshness = computed(() => resolveTrackerFreshness({
    statusTimestamp: tracker.status.value?.timestamp ?? null,
    now: nowSecond.value,
    activityEndAt: selectedActivityEndAt.value,
  }))
  const trackerAgeLabel = computed(() => {
    const seconds = trackerFreshness.value.ageSeconds ?? 0
    const minutes = Math.max(1, Math.round(seconds / 60))
    return minutes < 60
      ? translate("rankBorder.intervals.minutes", { value: minutes })
      : translate("rankBorder.intervals.hours", { value: Math.round(minutes / 60) })
  })
  const trackerStatus = computed(() => resolveTrackerStatus({
    replaying: !isPlaybackLive.value,
    freshness: trackerFreshness.value.state,
    session: userStore.isSessionPending ? "pending" : userStore.isLoggedIn ? "signed-in" : "signed-out",
    realtime: realtime.state.value,
  }))
  const trackerStatusTone = computed(() => trackerStatus.value.tone)
  const trackerStatusLabel = computed(() => translate(trackerStatus.value.labelKey, { age: trackerAgeLabel.value }))
  /** Explicit warning line under the toolbar while the data is stale or outdated (live view only). */
  const trackerStaleWarning = computed(() => {
    const freshness = trackerFreshness.value.state
    if (!isPlaybackLive.value || (freshness !== "stale" && freshness !== "outdated")) {
      return null
    }
    return translate("rankBorder.meta.staleWarning", { age: trackerAgeLabel.value })
  })

  watch(realtimeTopic, (topic) => realtime.follow(topic), { immediate: true })

  watch(
    [selectedRegion, selectedEventIdNumber, mode, selectedWorldBloomCharacterIdNumber, playbackAt],
    () => {
      refreshController?.abort()
      clearRows()
      void refreshData()
    },
    { immediate: true },
  )

  // The ranking is the same for everybody; signing in only decides between the
  // socket and the poll. The page usually opens before the session is known.
  watch([() => userStore.isLoggedIn, realtime.state], schedulePoll)

  // Growths of the old window are no longer shown; the ones of the new window
  // come with the next overview.
  watch(selectedIntervalSeconds, () => void refreshData())

  if (typeof document !== "undefined") {
    document.addEventListener("visibilitychange", handleVisibilityChange)
  }

  onScopeDispose(() => {
    // The gate first: a refresh ending from here on must not start anything.
    refreshGate.dispose()
    realtime.dispose()
    refreshController?.abort()
    stopPoll()
    clearNumberFlashTimer()
    if (typeof document !== "undefined") {
      document.removeEventListener("visibilitychange", handleVisibilityChange)
    }
  })

  /** Hidden tabs skip pushes and polls; becoming visible again does one catch-up refresh. */
  function handleVisibilityChange() {
    if (isDocumentHidden() || !canRefresh.value || !isPlaybackLive.value) {
      return
    }
    if (!realtimeTopic.value) {
      void refreshData()
      return
    }
    realtime.reconnectNow()
    void refreshGate.resume()
  }

  function clearRows() {
    top100.value = emptyTop100State()
    changes.value = NO_CHANGES
    tracker.lines.value = []
    tracker.growths.value = []
    tracker.growthIntervalSeconds.value = null
  }

  /**
   * Refresh now (or once more after the in-flight refresh). Direct refreshes
   * always use the unversioned path; realtime pushes go through the gate.
   */
  function refreshData() {
    return refreshGate.request("direct")
  }

  /**
   * `version` is the tracker cache epoch from the latest `updated` push. With a
   * version the overview is read over cacheable HTTP (`v=`); without one the
   * request revalidates.
   */
  async function runRefresh(version: number | null) {
    stopPoll()
    if (!canRefresh.value) {
      return
    }

    const controller = new AbortController()
    refreshController = controller
    liveRefreshing.value = true
    try {
      const intervalSeconds = selectedIntervalSeconds.value
      const cacheKey = top100CacheKey()
      showRememberedTop100(cacheKey)
      const previousLines = borderLineState()
      await tracker.refresh({
        endpoint: trackerEndpoint,
        region: selectedRegion.value,
        eventId: selectedEventIdNumber.value,
        mode: mode.value,
        worldBloomCharacterId: selectedWorldBloomCharacterIdNumber.value || null,
        intervalSeconds,
        userId: null,
        rank: null,
        playbackAt: playbackAt.value,
        version: isPlaybackLive.value ? version : null,
        signal: controller.signal,
      })
      if (controller.signal.aborted || tracker.error.value) {
        return
      }

      const next = applyTop100Overview(top100.value, {
        topRankings: tracker.topRankings.value,
        topPlayerGrowths: tracker.topPlayerGrowths.value,
        topRankGrowths: tracker.topRankGrowths.value,
      }, intervalSeconds)
      top100.value = next.state
      rememberTop100(cacheKey, next.state.details)
      flashChanges(mergeChanges(next.changes, findLineChanges(previousLines, borderLineState())))
    } finally {
      liveRefreshing.value = false
      if (!controller.signal.aborted) {
        answeredScope.value = top100CacheKey()
      }
    }
  }

  function borderLineState(): BorderLineState {
    return {
      lines: tracker.lines.value,
      growths: tracker.growths.value,
      intervalSeconds: tracker.growthIntervalSeconds.value,
    }
  }

  /**
   * Publish the change marks exactly once per refresh; the value spans in the
   * rows are keyed by their value, so a changed value remounts its span and
   * restarts the one-shot CSS animation without any rAF class juggling. One
   * timer clears the marks after the animation so the highlight color drops.
   */
  function flashChanges(next: RankBorderChanges) {
    if (next.scoreRanks.size === 0 && next.growthRanks.size === 0) {
      return
    }

    changes.value = next
    clearNumberFlashTimer()
    numberFlashTimer = setTimeout(() => {
      numberFlashTimer = null
      changes.value = NO_CHANGES
    }, NUMBER_FLASH_MS)
  }

  function clearNumberFlashTimer() {
    if (numberFlashTimer) {
      clearTimeout(numberFlashTimer)
      numberFlashTimer = null
    }
  }

  function top100CacheKey() {
    return [
      trackerEndpoint,
      selectedRegion.value,
      selectedEventIdNumber.value,
      mode.value,
      selectedWorldBloomCharacterIdNumber.value || "",
      playbackAt.value ?? "live",
    ].join(":")
  }

  function showRememberedTop100(key: string) {
    const cached = hasTop100Data.value ? undefined : top100MemoryCache.get(key)
    if (cached && Date.now() - cached.cachedAt <= TOP_100_DETAIL_CACHE_TTL_MS) {
      top100.value = restoreTop100State(cached.details)
    }
  }

  function rememberTop100(key: string, details: ReadonlyMap<number, RankBorderLatest>) {
    if (details.size === 0) {
      return
    }

    top100MemoryCache.delete(key)
    top100MemoryCache.set(key, { cachedAt: Date.now(), details })
    for (const oldestKey of top100MemoryCache.keys()) {
      if (top100MemoryCache.size <= TOP_100_MEMORY_CACHE_LIMIT) {
        break
      }
      top100MemoryCache.delete(oldestKey)
    }
  }

  /**
   * Signed-out visitors poll the public overview. Each poll revalidates with
   * the ETag, so an unchanged overview costs a 304. Signed-in people wait for
   * the socket, except on development trackers that may have none.
   */
  function schedulePoll() {
    stopPoll()
    const polls = !userStore.isLoggedIn || (realtime.state.value === "error" && mayPollInsteadOfSocket(trackerEndpoint))
    if (!polls || !canRefresh.value || !isPlaybackLive.value) {
      return
    }

    pollTimer = setTimeout(() => {
      pollTimer = null
      // Hidden tabs stop polling; the visibility handler refreshes on return.
      if (!isDocumentHidden()) {
        void refreshData()
      }
    }, resolveNextPollDelay())
  }

  function stopPoll() {
    if (pollTimer) {
      clearTimeout(pollTimer)
      pollTimer = null
    }
  }

  function resolveNextPollDelay() {
    const latestTimestamp = latestTrackerTimestamp.value
    if (!latestTimestamp) {
      return MAX_LIVE_REFRESH_MS
    }

    const ageSeconds = Math.max(0, Math.floor(Date.now() / 1000) - latestTimestamp)
    const secondsUntilNextTrackerTick = TRACKER_UPDATE_INTERVAL_SECONDS - (ageSeconds % TRACKER_UPDATE_INTERVAL_SECONDS)
    return Math.min(
      MAX_LIVE_REFRESH_MS,
      Math.max(MIN_LIVE_REFRESH_MS, secondsUntilNextTrackerTick * 1000),
    )
  }

  return {
    tracker,
    liveRefreshing,
    realtimeOnline: realtime.online,
    top100Details,
    canRefresh,
    top100Rows,
    hasTop100Data,
    segmentRows,
    hasSegmentData,
    awaitingFirstAnswer,
    latestTrackerTimestamp,
    trackerStatusTone,
    trackerStatusLabel,
    trackerFreshness,
    trackerStaleWarning,
    refreshData,
  }
}

function mayPollInsteadOfSocket(endpoint: string) {
  return import.meta.env.DEV
    || import.meta.env.VITE_HARUKI_EVENT_TRACKER_ALLOW_REST_FALLBACK === "true"
    || isLocalMockTrackerEndpoint(endpoint)
}
