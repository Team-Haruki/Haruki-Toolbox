import type { ComboboxOption } from "@/shared/components/Combobox.vue"
import { formatNumberCN } from "@/lib/number-format"
import type { ComparisonTargetKind } from "./comparison-target"
import type { Translate } from "./duration-label"
import type { RankBorderLatest, RankBorderOverview, RankBorderTracePoint } from "./rank-border"
import { traceRecordsForWindow } from "./rank-border-chart"
import { formatGrowth, formatLoopCount, formatPerHour, formatPt, formatTargetRank } from "./rank-border-format"
import type { RankBorderHeatmapWindow } from "./rank-border-types"
import { plainPlayerName } from "./rich-name"
import { resolveTraceMetricStats, type TraceMetricStats } from "./trace-stats"

/** The comparison table of the detail page, and what can be added to it. */

export type ComparisonTableRow = {
  id: string
  label: string
  color: string | null
  removable: boolean
  loading: boolean
  error: boolean
  currentLabel: string
  gapLabel: string | null
  gapTone: "up" | "down" | null
  hourlySpeedLabel: string
  recentAverageLabel: string
  latestPointLabel: string
  threeWindowSpeedLabel: string
  loopCountLabel: string
}

type ComparisonEntry = {
  id: string
  label: string
  trace: RankBorderTracePoint[]
  current: RankBorderLatest | null
  loading: boolean
  error: boolean
}

const COMPARISON_COLORS = [
  "rgb(168 85 247 / 0.9)",
  "rgb(249 115 22 / 0.9)",
  "rgb(236 72 153 / 0.9)",
]

/** The colour a comparison has in the table, the legends and the charts. */
export function comparisonColor(index: number): string {
  return COMPARISON_COLORS[index % COMPARISON_COLORS.length]!
}

/** A trace narrowed to the hour picked in the heatmap, or whole without one. */
export function scopeTrace(trace: RankBorderTracePoint[], window: RankBorderHeatmapWindow | null) {
  return window ? traceRecordsForWindow(trace, window.start, window.end, true) : trace
}

function statLabels(stats: TraceMetricStats) {
  return {
    hourlySpeedLabel: formatPerHour(stats.hourlySpeed),
    recentAverageLabel: formatPt(stats.recentAveragePt),
    latestPointLabel: formatGrowth(stats.latestPointGrowth),
    threeWindowSpeedLabel: formatPerHour(stats.threeWindowSpeed),
    loopCountLabel: formatLoopCount(stats.loopCount),
  }
}

/** The page's own target first, then every comparison with its distance to it. */
export function buildComparisonRows(input: {
  primary: { label: string; score: number | null; stats: TraceMetricStats }
  comparisons: readonly ComparisonEntry[]
  intervalSeconds: number
  window: RankBorderHeatmapWindow | null
}): ComparisonTableRow[] {
  const { primary, comparisons, intervalSeconds, window } = input
  return [
    {
      id: "primary",
      label: primary.label,
      color: null,
      removable: false,
      loading: false,
      error: false,
      currentLabel: formatPt(primary.score),
      gapLabel: null,
      gapTone: null,
      ...statLabels(primary.stats),
    },
    ...comparisons.map((entry, index): ComparisonTableRow => {
      const stats = resolveTraceMetricStats(scopeTrace(entry.trace, window), entry.trace, intervalSeconds, window)
      const score = stats.latest?.score ?? entry.current?.score ?? null
      const gap = primary.score != null && score != null ? primary.score - score : 0
      return {
        id: entry.id,
        label: entry.label,
        color: comparisonColor(index),
        removable: true,
        loading: entry.loading,
        error: !entry.loading && entry.error,
        currentLabel: formatPt(score),
        gapLabel: gap === 0 ? null : formatNumberCN(Math.abs(gap)),
        gapTone: gap === 0 ? null : gap > 0 ? "up" : "down",
        ...statLabels(stats),
      }
    }),
  ]
}

/** Every seat and border line except the page's own seat, line or player. */
export function buildComparisonTargetOptions(
  overview: RankBorderOverview | null,
  isSelf: (kind: ComparisonTargetKind, query: string) => boolean,
  t: Translate,
): ComboboxOption[] {
  if (!overview) {
    return []
  }

  const seats = overview.topRankings
    .filter((entry) => !isSelf("rank", String(entry.rank)) && !(entry.userId != null && isSelf("user", entry.userId)))
    .map((entry) => {
      // In-game colour tags would get in the way of the label and the search.
      const name = plainPlayerName(entry.name)
      return {
        value: `rank:${entry.rank}`,
        label: name ? `#${entry.rank} ${name}` : `#${entry.rank}`,
        keywords: [`t${entry.rank}`, `#${entry.rank}`, String(entry.rank), name ?? ""],
      }
    })
  const lines = overview.borderLines
    .filter((line) => !isSelf("line", String(line.rank)))
    .map((line) => ({
      value: `line:${line.rank}`,
      label: formatTargetRank(line.rank),
      tags: [{
        label: t("rankBorder.result.borderLine"),
        class: "border-cyan-200 bg-cyan-50 text-cyan-800 dark:border-cyan-500/30 dark:bg-cyan-500/10 dark:text-cyan-100",
      }],
      keywords: [`t${line.rank}`, String(line.rank)],
    }))
  return [...seats, ...lines]
}
