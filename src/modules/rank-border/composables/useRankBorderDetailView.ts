import { computed, shallowRef, watch, type ComputedRef } from "vue"
import { useI18n } from "vue-i18n"
import type { RouteLocationRaw } from "vue-router"
import { resolveSekaiRegionLabel } from "@/lib/sekai-region"
import { buildPlannerPlanKey } from "@/shared/sekai/event-planner/planner-calendar"
import { useEventPlannerStore } from "@/shared/stores/event-planner"
import { useUserStore } from "@/shared/stores/user"
import {
  buildComparisonRows,
  buildComparisonTargetOptions,
  comparisonColor,
  scopeTrace,
} from "../lib/detail-comparison"
import { buildRankBorderDetailQuery, type RankBorderDetailParams, type RankBorderDetailTargetInput } from "../lib/detail-link"
import {
  buildKeyLineRows,
  buildNeighbourRows,
  buildProjectionRivals,
  listFieldSpeeds,
  playerSpeed,
  type DetailStandingInput,
} from "../lib/detail-standing"
import { resolveDetailStatus, resolveRankingPeriod } from "../lib/detail-status"
import {
  buildDailyColumns,
  buildDailyRows,
  buildHolderColumns,
  buildHolderRows,
} from "../lib/detail-tables"
import { buildProfileHonorViews, isLatestResult, resolveLeaderVisual, sanitizeDomId } from "../lib/honor-visuals"
import { buildPlannerOverlay } from "../lib/planner-overlay"
import { formatPt, formatRank, formatTargetRank, formatTimestamp } from "../lib/rank-border-format"
import type { RankBorderChartTimeDomain, RankBorderHeatmapWindow } from "../lib/rank-border-types"
import { parseRichNameSegments, plainPlayerName } from "../lib/rich-name"
import { resolveTraceMetricStats } from "../lib/trace-stats"
import { useIntervalOptions } from "./useIntervalOptions"
import { useNowSecond } from "./useNowSecond"
import type { useRankBorderDetailPage } from "./useRankBorderDetailPage"
import { useRankBorderHonors } from "./useRankBorderHonors"
import type { useRankBorderMasterData } from "./useRankBorderMasterData"

/**
 * What the detail page shows, derived from what it has loaded. The figures
 * and rows are built by the plain functions in `../lib/detail-*`; this wires
 * them to the page, one group of props per panel. It requests nothing itself
 * apart from the card and honor tables, once there is a player to draw.
 */
export function useRankBorderDetailView(
  params: ComputedRef<RankBorderDetailParams | null>,
  page: ReturnType<typeof useRankBorderDetailPage>,
  masterData: ReturnType<typeof useRankBorderMasterData>,
) {
  const { t } = useI18n()
  const userStore = useUserStore()
  const plannerStore = useEventPlannerStore()
  const intervalOptions = useIntervalOptions()
  // Plans count by the hour, so the minute is close enough.
  const nowSecond = useNowSecond(60_000)

  const { current, overview, activeTrace, comparisons } = page

  /** An hour picked in the heatmap: the charts and figures narrow to it. */
  const selectedWindow = shallowRef<RankBorderHeatmapWindow | null>(null)
  watch(() => params.value?.target, () => {
    selectedWindow.value = null
  })

  const lineRank = computed(() => params.value?.target.kind === "line" ? params.value.target.rank : null)
  const isLine = computed(() => lineRank.value != null)
  /** A seat or a border line: its trace is the line's history, not one player's games. */
  const seatView = computed(() => isLine.value || page.traceSource.value === "border")
  const player = computed(() => current.value && isLatestResult(current.value) ? current.value : null)
  const playerName = computed(() => plainPlayerName(player.value?.name))
  const intervalSeconds = computed(() => params.value?.intervalSeconds ?? 3600)

  function linkTo(target: RankBorderDetailTargetInput): RouteLocationRaw | null {
    return params.value ? { path: "/rank-border/detail", query: buildRankBorderDetailQuery(params.value, target) } : null
  }

  // --- Event -------------------------------------------------------------------

  // While master data resolves the header says so instead of showing a raw "#184".
  const eventLabel = computed(() =>
    masterData.selectedEvent.value?.label
    ?? (masterData.loading.value ? t("rankBorder.fields.loadingEvents") : `#${params.value?.eventId ?? "?"}`),
  )
  const regionLabel = computed(() => params.value ? resolveSekaiRegionLabel(params.value.region, t) : "")

  const period = computed(() => {
    const chapterId = params.value?.mode === "world_bloom" ? params.value.worldBloomCharacterId : null
    const chapter = masterData.worldBloomCharacterOptions.value.find((option) => option.id === chapterId) ?? null
    return resolveRankingPeriod(masterData.selectedEvent.value, chapter)
  })

  // --- Trace and figures ---------------------------------------------------------

  const scopedTrace = computed(() => scopeTrace(activeTrace.value, selectedWindow.value))
  const scopeLabel = computed(() =>
    selectedWindow.value?.label
    ?? intervalOptions.value.find((option) => option.value === String(intervalSeconds.value))?.label
    ?? "-",
  )
  const stats = computed(() =>
    resolveTraceMetricStats(scopedTrace.value, activeTrace.value, intervalSeconds.value, selectedWindow.value),
  )
  const hasFigures = computed(() => current.value != null || stats.value.latest != null)

  const score = computed(() => current.value?.score ?? stats.value.latest?.score ?? null)
  /** A picked hour is history, not a pace to project from. */
  const liveSpeed = computed(() => selectedWindow.value ? null : stats.value.hourlySpeed)
  const rankLabel = computed(() =>
    isLine.value ? formatTargetRank(current.value?.rank ?? lineRank.value) : formatRank(current.value?.rank),
  )

  /**
   * The moment the page's data describes: the newest sample it holds, never
   * past the event's end. Idle times and holds are measured against this, so a
   * stalled tracker does not read as a player gone quiet.
   */
  const dataNow = computed(() => Math.min(
    period.value.endAt ?? Number.POSITIVE_INFINITY,
    Math.max(
      overview.value?.asOf ?? Math.floor(Date.now() / 1000),
      current.value?.timestamp ?? 0,
      activeTrace.value[activeTrace.value.length - 1]?.timestamp ?? 0,
    ),
  ))

  // --- Hero ----------------------------------------------------------------------

  const { honorContext } = useRankBorderHonors(
    computed(() => params.value?.region ?? "cn"),
    computed(() => player.value != null && (player.value.cardId != null || player.value.profileHonors.length > 0)),
  )

  const standing = computed<DetailStandingInput>(() => ({
    subject: {
      isLine: isLine.value,
      rank: current.value?.rank ?? null,
      name: playerName.value,
      score: score.value,
      speed: liveSpeed.value,
      previous: page.previous.value,
      next: page.next.value,
    },
    overview: overview.value,
    t,
    linkTo,
  }))

  const status = computed(() => {
    const value = resolveDetailStatus({
      isLine: isLine.value,
      notRanked: page.notRanked.value,
      rank: current.value?.rank ?? null,
    })
    return value && { label: t(value.labelKey), tone: value.tone }
  })

  // Apart from the rest of the hero: another hour or a new speed does not draw them again.
  const leader = computed(() => player.value ? resolveLeaderVisual(player.value, honorContext.value) : null)
  const honors = computed(() => player.value
    ? buildProfileHonorViews(
        player.value,
        honorContext.value,
        3,
        `detail-page-${sanitizeDomId(player.value.userId ?? String(player.value.rank))}`,
      )
    : [])

  const hero = computed(() => ({
    isLine: isLine.value,
    leader: leader.value,
    honors: honors.value,
    titleSegments: parseRichNameSegments(isLine.value
      ? t("rankBorder.result.borderLineTitle", { rank: formatTargetRank(lineRank.value) })
      : player.value?.name ?? page.profile.value?.name ?? t("rankBorder.result.unknownPlayer")),
    status: status.value,
    rankLabel: rankLabel.value,
    scoreLabel: formatPt(score.value),
    latestLabel: t("rankBorder.result.latest", {
      value: formatTimestamp(current.value?.timestamp ?? stats.value.latest?.timestamp),
    }),
    notRankedHint: page.notRanked.value ? t("rankBorder.result.notRankedHint") : null,
    profileWord: isLine.value
      ? null
      : (player.value?.profileWord ?? page.profile.value?.profileWord)?.trim() || null,
    // A border line has no identity of its own; name the player sitting on it instead.
    holderName: isLine.value ? playerName.value : null,
    neighbours: buildNeighbourRows(standing.value),
    neighboursTitle: t(isLine.value ? "rankBorder.detail.nearbyLines" : "rankBorder.detail.nearby"),
    lines: buildKeyLineRows(standing.value),
  }))

  // --- Dashboard -------------------------------------------------------------------

  const dashboard = computed(() => ({
    trace: scopedTrace.value,
    fullTrace: activeTrace.value,
    stats: stats.value,
    seatView: seatView.value,
    scopeLabel: scopeLabel.value,
    window: selectedWindow.value,
    dataNow: dataNow.value,
    eventStartAt: period.value.startAt,
    eventEndAt: period.value.endAt,
    score: score.value,
    liveSpeed: liveSpeed.value,
    selfLabel: rankLabel.value,
    rivals: buildProjectionRivals(standing.value),
    field: listFieldSpeeds(overview.value),
    fieldOwn: playerSpeed(overview.value, player.value?.userId),
  }))

  // --- Comparisons -------------------------------------------------------------------

  /** The page's own target as it appears in the comparison table and chart legends. */
  const primaryLabel = computed(() =>
    isLine.value ? formatTargetRank(lineRank.value) : playerName.value ?? formatRank(current.value?.rank),
  )
  const comparisonRows = computed(() => buildComparisonRows({
    primary: {
      label: primaryLabel.value,
      score: stats.value.latest?.score ?? current.value?.score ?? null,
      stats: stats.value,
    },
    comparisons: comparisons.value,
    intervalSeconds: intervalSeconds.value,
    window: selectedWindow.value,
  }))
  const comparisonTargetOptions = computed(() => buildComparisonTargetOptions(overview.value, page.isSelfComparison, t))

  // --- Charts ---------------------------------------------------------------------------

  /** The plan of the person's own account for this event, when they made one. */
  const plannerValues = computed(() => {
    const value = params.value
    const event = masterData.selectedEvent.value
    if (!value || !event || value.target.kind !== "user" || !value.target.own || selectedWindow.value) {
      return []
    }

    const { userId } = value.target
    const isBound = userStore.activeGameAccountBindings
      ?.some((binding) => String(binding.userId) === userId && binding.server === value.region)
    const plan = isBound
      ? plannerStore.getPlan(buildPlannerPlanKey(`${value.region}:${userId}`, value.region, String(value.eventId)))
      : null
    return plan ? buildPlannerOverlay(plan, event, nowSecond.value * 1000) : []
  })

  const timeDomain = computed<RankBorderChartTimeDomain | null>(() => {
    if (selectedWindow.value) {
      return { start: selectedWindow.value.start, end: selectedWindow.value.end }
    }
    const first = scopedTrace.value[0]
    const last = scopedTrace.value[scopedTrace.value.length - 1]
    if (!first || !last || first === last) {
      return null
    }
    const start = period.value.startAt ?? first.timestamp
    return { start, end: Math.max(last.timestamp, start + 1) }
  })

  const charts = computed(() => ({
    records: scopedTrace.value,
    comparisons: comparisons.value.map((entry, index) => ({
      key: entry.id,
      label: entry.label,
      color: comparisonColor(index),
      records: scopeTrace(entry.trace, selectedWindow.value),
    })),
    timeDomain: timeDomain.value,
    // A picked hour zooms the score axis in; the whole event starts at zero.
    scoreZeroBaseline: selectedWindow.value == null,
    plannerValues: plannerValues.value,
    primaryLabel: primaryLabel.value,
    scopeLabel: scopeLabel.value,
  }))

  // --- Tables ------------------------------------------------------------------------------

  const dailyColumns = computed(() => buildDailyColumns(seatView.value, t))
  const dailyRows = computed(() => buildDailyRows(activeTrace.value, seatView.value, t))
  const holderColumns = computed(() => buildHolderColumns(t))
  const holderRows = computed(() => seatView.value
    ? buildHolderRows({ trace: activeTrace.value, overview: overview.value, dataNow: dataNow.value, t, linkTo })
    : [])

  return {
    intervalOptions,
    intervalSeconds,
    selectedWindow,
    eventLabel,
    regionLabel,
    period,
    scopeLabel,
    seatView,
    /** Whether there is anything to show: "showing the last data" is only true then. */
    hasFigures,
    hasChart: computed(() => stats.value.hasChart),
    hero,
    dashboard,
    comparisonRows,
    comparisonTargetOptions,
    charts,
    dailyColumns,
    dailyRows,
    holderColumns,
    holderRows,
  }
}
