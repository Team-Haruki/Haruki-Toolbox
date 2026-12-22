<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, provide, ref, watch } from "vue"
import { useI18n } from "vue-i18n"
import { useRouter } from "vue-router"
import { DATE_FORMAT_PRESETS, formatLocalizedDateTime } from "@/lib/date-time"
import { EXPANSION_MEMORY_STORAGE_KEY, matchExpansionMemory, serializeExpansionMemory } from "../lib/expansion-memory"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import RankBorderLines from "../components/RankBorderLines.vue"
import RankBorderTooltip from "../components/RankBorderTooltip.vue"
import RankJumpRail from "../components/RankJumpRail.vue"
import RankLeaderboard from "../components/RankLeaderboard.vue"
import RankOverviewSummary from "../components/RankOverviewSummary.vue"
import RankReplayRail from "../components/RankReplayRail.vue"
import RankToolbar from "../components/RankToolbar.vue"
import { RANK_BORDER_CONTEXT_KEY } from "../composables/rank-border-context"
import { useNowSecond } from "../composables/useNowSecond"
import { useRankBorderHonors } from "../composables/useRankBorderHonors"
import { useRankBorderLive } from "../composables/useRankBorderLive"
import { useRankBorderQuery } from "../composables/useRankBorderQuery"
import { useRankBorderTooltip } from "../composables/useRankBorderTooltip"
import { isLatestResult } from "../lib/honor-visuals"
import {
  buildRankBorderDetailQuery,
  type RankBorderDetailTargetInput,
} from "../lib/detail-link"
import {
  DEFAULT_REPLAY_WINDOW_SECONDS,
  PERSONAL_COLLECTION_LIMIT,
  TRACKER_UPDATE_INTERVAL_SECONDS,
} from "../lib/rank-border-constants"
import {
  formatGrowth,
  formatPerHour,
  formatPt,
  formatRank,
  formatTargetRank,
  formatTimestamp,
} from "../lib/rank-border-format"
import type { RichNameSegment } from "../lib/rank-border-types"
import { parseRichNameSegments, richNameSegmentStyle } from "../lib/rich-name"
import { resolveExpandedRank, resolveRowExpansionKey, type RowExpansionKey } from "../lib/row-expansion"

const { t } = useI18n()
const router = useRouter()

const query = useRankBorderQuery()
const {
  selectedRegion,
  selectedEventId,
  mode,
  selectedWorldBloomCharacterId,
  hideProfileAssets,
  selectedActivityStartAt,
  selectedActivityEndAt,
  selectedIntervalSeconds,
  selectedEventIdNumber,
  selectedWorldBloomCharacterIdNumber,
} = query

// Shared low-frequency clock: relative times and replay bounds read this
// instead of a per-second interval.
const nowSecond = useNowSecond(15_000)

const playbackAt = ref<number | null>(null)
const playbackDraftAt = ref<number | null>(null)
const isMobileViewport = ref(matchViewport("(max-width: 767px)"))
const {
  tooltip: rankBorderTooltip,
  showTooltip: showRankBorderTooltip,
  moveTooltip: moveRankBorderTooltip,
  hideTooltip: hideRankBorderTooltip,
} = useRankBorderTooltip()
// Seats stay expanded for the player, not the rank (see lib/row-expansion).
const expandedRowKey = ref<RowExpansionKey | null>(null)
const visibleRank = ref<number | null>(null)
// Which list a narrow page shows (both show side by side from `xl`).
const narrowPanel = ref<"lines" | "board">("lines")

const live = useRankBorderLive({
  selectedRegion,
  mode,
  selectedEventIdNumber,
  selectedWorldBloomCharacterIdNumber,
  selectedIntervalSeconds,
  playbackAt,
  nowSecond,
  selectedActivityEndAt,
})
const {
  top100Details,
  top100Rows,
  canRefresh,
  latestTrackerTimestamp,
} = live

const shouldRenderProfileAssets = computed(() => !hideProfileAssets.value)

const replayBounds = computed(() => {
  const now = nowSecond.value
  const latest = latestTrackerTimestamp.value ?? now
  const start = selectedActivityStartAt.value ?? Math.max(0, latest - DEFAULT_REPLAY_WINDOW_SECONDS)
  const expectedEnd = selectedActivityEndAt.value ?? now
  const end = Math.max(start + 1, Math.min(now, Math.max(expectedEnd, latest)))
  return { start, end }
})

const activityReplayReady = computed(() =>
  canRefresh.value && replayBounds.value.end - replayBounds.value.start >= 60,
)
const isPlaybackLive = computed(() => playbackAt.value == null)
const playbackDisplayAt = computed(() =>
  clampNumber(playbackDraftAt.value ?? playbackAt.value ?? replayBounds.value.end, replayBounds.value.start, replayBounds.value.end),
)
const playbackStatusLabel = computed(() =>
  isPlaybackLive.value && playbackDraftAt.value == null
    ? t("rankBorder.result.activityReplayLive")
    : t("rankBorder.result.activityReplayAt", { time: formatTimestamp(playbackDisplayAt.value) }),
)

const hasProfileAssetPayload = computed(() => {
  if (!shouldRenderProfileAssets.value) {
    return false
  }

  const values = Array.from(top100Details.value.values()).filter(isLatestResult)
  return values.some((item) => item.cardId != null || item.profileHonors.length > 0)
})
const honors = useRankBorderHonors(selectedRegion, hasProfileAssetPayload)

const expandedRank = computed(() => resolveExpandedRank(expandedRowKey.value, top100Rows.value))

function toggleRowExpansion(rank: number) {
  expandedRowKey.value = expandedRank.value === rank ? null : resolveRowExpansionKey(rank, top100Rows.value)
}

// Coming back from the detail page restores the scroll position (router scroll
// memory) and, through sessionStorage, the row that was expanded when leaving.
const expansionScope = computed(() => ({
  region: selectedRegion.value,
  eventId: selectedEventId.value,
  mode: mode.value,
  worldBloomCharacterId: selectedWorldBloomCharacterId.value,
}))

function rememberExpandedRow() {
  try {
    if (expandedRowKey.value) {
      sessionStorage.setItem(EXPANSION_MEMORY_STORAGE_KEY, serializeExpansionMemory(expansionScope.value, expandedRowKey.value))
    } else {
      sessionStorage.removeItem(EXPANSION_MEMORY_STORAGE_KEY)
    }
  } catch {
    // Private mode or a full store: the row simply starts collapsed.
  }
}

function restoreExpandedRow() {
  try {
    const key = matchExpansionMemory(sessionStorage.getItem(EXPANSION_MEMORY_STORAGE_KEY), expansionScope.value)
    sessionStorage.removeItem(EXPANSION_MEMORY_STORAGE_KEY)
    if (key) {
      expandedRowKey.value = key
      // Coming back from a player's detail page: reopen the list that row is in.
      narrowPanel.value = "board"
    }
  } catch {
    // Same as above.
  }
}

restoreExpandedRow()

function openDetailPage(target: RankBorderDetailTargetInput) {
  rememberExpandedRow()
  void router.push({
    path: "/rank-border/detail",
    query: buildRankBorderDetailQuery({
      region: selectedRegion.value,
      eventId: selectedEventIdNumber.value,
      mode: mode.value,
      worldBloomCharacterId: selectedWorldBloomCharacterIdNumber.value || null,
      intervalSeconds: selectedIntervalSeconds.value,
    }, target),
  })
}

function reportVisibleRank(rank: number | null) {
  visibleRank.value = rank
}

function jumpToRank(rank: number) {
  if (!rank) {
    return
  }

  visibleRank.value = rank
  expandedRowKey.value = resolveRowExpansionKey(rank, top100Rows.value)
  narrowPanel.value = rank <= PERSONAL_COLLECTION_LIMIT ? "board" : "lines"
  void nextTick(() => {
    document.querySelector<HTMLElement>(`[data-rank-border-row="${rank}"]`)?.scrollIntoView({
      behavior: "smooth",
      block: "center",
    })
  })
}

provide(RANK_BORDER_CONTEXT_KEY, {
  query,
  live,
  honors,
  ui: {
    awaitingStandings: computed(() => query.masterOptions.loading.value || live.awaitingFirstAnswer.value),
    isMobileViewport,
    nowSecond,
    shouldRenderProfileAssets,
    expandedRank,
    toggleRowExpansion,
    openDetailPage,
    reportVisibleRank,
    visibleRank,
    jumpToRank,
    formatRank,
    formatTargetRank,
    formatPt,
    formatGrowth,
    formatPerHour,
    formatTimestamp,
    formatElapsed,
    elapsedSince,
    formatUserLabel,
    richUserLabelSegments,
    richNameSegmentStyle,
    showRankBorderTooltip,
    moveRankBorderTooltip,
    hideRankBorderTooltip,
    activityReplayReady,
    playbackStatusLabel,
    isPlaybackLive,
    playbackDraftAt,
    resetPlaybackLive,
    replayBounds,
    playbackDisplayAt,
    formatReplayTick,
    updatePlaybackDraft,
    commitPlaybackDraft,
  },
})

watch([selectedRegion, selectedEventId, mode, selectedWorldBloomCharacterId], () => {
  playbackAt.value = null
  playbackDraftAt.value = null
  expandedRowKey.value = null
})

watch(replayBounds, (bounds) => {
  if (playbackAt.value != null) {
    playbackAt.value = clampNumber(playbackAt.value, bounds.start, bounds.end)
  }
  if (playbackDraftAt.value != null) {
    playbackDraftAt.value = clampNumber(playbackDraftAt.value, bounds.start, bounds.end)
  }
})

onMounted(() => {
  updateViewportFlags()
  window.addEventListener("resize", updateViewportFlags, { passive: true })
})

onBeforeUnmount(() => {
  window.removeEventListener("resize", updateViewportFlags)
})

function matchViewport(queryText: string) {
  return typeof window !== "undefined" ? window.matchMedia(queryText).matches : false
}

function updateViewportFlags() {
  isMobileViewport.value = matchViewport("(max-width: 767px)")
}

function updatePlaybackDraft(value: Event) {
  if (!(value.target instanceof HTMLInputElement)) {
    return
  }

  playbackDraftAt.value = clampNumber(Number(value.target.value), replayBounds.value.start, replayBounds.value.end)
}

function commitPlaybackDraft(value?: Event) {
  if (value?.target instanceof HTMLInputElement) {
    playbackDraftAt.value = clampNumber(Number(value.target.value), replayBounds.value.start, replayBounds.value.end)
  }

  const bounds = replayBounds.value
  const nextPlaybackAt = clampNumber(playbackDraftAt.value ?? bounds.end, bounds.start, bounds.end)
  playbackAt.value = nextPlaybackAt >= bounds.end - TRACKER_UPDATE_INTERVAL_SECONDS
    ? null
    : nextPlaybackAt
  playbackDraftAt.value = null
}

function resetPlaybackLive() {
  playbackAt.value = null
  playbackDraftAt.value = null
}

function clampNumber(value: number | null | undefined, min: number, max: number) {
  const parsed = Number(value)
  if (!Number.isFinite(parsed)) {
    return min
  }

  return Math.min(max, Math.max(min, Math.round(parsed)))
}

// Slider endpoints: the year is known, the hour is what the replay is about.
function formatReplayTick(timestamp: number | null | undefined) {
  if (!timestamp) {
    return "-"
  }

  return formatLocalizedDateTime(timestamp * 1000, {
    ...DATE_FORMAT_PRESETS.monthDay,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }, "-")
}

function formatElapsed(seconds: number | null | undefined) {
  if (typeof seconds !== "number") {
    return "-"
  }

  if (seconds < 60) {
    return t("rankBorder.time.secondsAgo", { value: seconds })
  }

  const minutes = Math.round(seconds / 60)
  if (minutes < 60) {
    return t("rankBorder.time.minutesAgo", { value: minutes })
  }

  const hours = Math.round(minutes / 60)
  return t("rankBorder.time.hoursAgo", { value: hours })
}

function elapsedSince(timestamp: number | null | undefined) {
  return timestamp ? Math.max(0, nowSecond.value - timestamp) : null
}

function formatUserLabel(result: { name: string | null } | null) {
  if (!result) {
    return "-"
  }

  return result.name ?? t("rankBorder.result.unknownPlayer")
}

function richUserLabelSegments(result: { name: string | null } | null, fallback = "-"): RichNameSegment[] {
  return parseRichNameSegments(result ? formatUserLabel(result) : fallback)
}
</script>

<template>
  <div class="flex w-full flex-1 flex-col items-center px-1 py-2 sm:px-0 sm:py-4">
    <div class="mx-auto grid w-full max-w-7xl gap-2 sm:gap-3">
      <RankToolbar />

      <RankOverviewSummary />

      <RankReplayRail />

      <!-- The lines people chase come first on a narrow page and sit beside
           the top 100 on a wide one, where they stay in view while the list
           scrolls. -->
      <!-- Below the two-column width the two lists are tabs, so neither sits
           a long scroll under the other. -->
      <Tabs v-model="narrowPanel" class="xl:hidden">
        <TabsList class="grid w-full grid-cols-2">
          <TabsTrigger value="lines">{{ t("rankBorder.overview.lines.title") }}</TabsTrigger>
          <TabsTrigger value="board">{{ t("rankBorder.overview.board.title") }}</TabsTrigger>
        </TabsList>
      </Tabs>
      <div class="grid min-w-0 gap-2 sm:gap-3 xl:grid-cols-[minmax(0,1fr)_25rem] xl:items-start">
        <div
          :class="[
            'min-w-0 xl:sticky xl:top-16 xl:col-start-2 xl:row-start-1 xl:block xl:max-h-[calc(100dvh-5rem)] xl:overflow-y-auto xl:overscroll-contain xl:rounded-xl',
            narrowPanel === 'lines' ? '' : 'hidden',
          ]"
        >
          <RankBorderLines />
        </div>
        <div :class="['min-w-0 gap-2 sm:gap-3 xl:col-start-1 xl:row-start-1 xl:grid', narrowPanel === 'board' ? 'grid' : 'hidden']">
          <RankJumpRail />
          <RankLeaderboard />
        </div>
      </div>
    </div>

    <RankBorderTooltip :tooltip="rankBorderTooltip" />
  </div>
</template>
