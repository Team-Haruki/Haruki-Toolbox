<script setup lang="ts">
import { computed, ref } from "vue"
import { useI18n } from "vue-i18n"
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { buildDetailCharts, type DetailChartComparisonSeries, type DetailChartOverlayValue } from "../lib/detail-charts"
import type { RankBorderTracePoint } from "../lib/rank-border"
import {
  formatChartTick,
  formatMomentSeconds,
  formatPerHour,
  formatPt,
  formatRank,
  formatTimeTick,
} from "../lib/rank-border-format"
import type { RankBorderChartMetric, RankBorderChartTimeDomain } from "../lib/rank-border-types"
import TrendChartCard from "./TrendChartCard.vue"

/**
 * The rank, score and speed charts of the detail page, and the dialog that
 * shows one of them larger with more samples and denser ticks.
 */
const props = defineProps<{
  records: RankBorderTracePoint[]
  comparisons: Array<DetailChartComparisonSeries & { label: string; color: string }>
  timeDomain: RankBorderChartTimeDomain | null
  scoreZeroBaseline: boolean
  /** Lines of the person's event plan on the score chart. */
  plannerValues: DetailChartOverlayValue[]
  primaryLabel: string
  scopeLabel: string
  showTooltip: (event: MouseEvent, label: string) => void
  moveTooltip: (event: MouseEvent) => void
  hideTooltip: () => void
}>()

const { t } = useI18n()

const metrics = computed(() => [
  { key: "rank" as const, title: t("rankBorder.result.rtrChart"), unit: "RT", svgClass: "text-sky-600 dark:text-sky-300" },
  { key: "score" as const, title: t("rankBorder.result.ptrChart"), unit: "pt", svgClass: "text-cyan-600 dark:text-cyan-300" },
  { key: "speed" as const, title: t("rankBorder.result.speedChart"), unit: "pt/h", svgClass: "text-emerald-600 dark:text-emerald-300" },
])

const expandedKey = ref<"rank" | "score" | "speed" | null>(null)
const expanded = computed(() => metrics.value.find((metric) => metric.key === expandedKey.value) ?? null)

const charts = computed(() => build("compact"))
// The dense build runs only while the dialog is open.
const expandedCharts = computed(() => expanded.value ? build("detailed") : null)

function build(density: "compact" | "detailed") {
  return buildDetailCharts({
    records: props.records,
    comparisons: props.comparisons,
    timeDomain: props.timeDomain,
    scoreZeroBaseline: props.scoreZeroBaseline,
    density,
    plannerValues: props.plannerValues,
    formatTick: formatChartTick,
    formatPoint,
    formatTimeTick,
    plannerLabel: (key) => t(key === "target" ? "rankBorder.comparison.targetLine" : "rankBorder.comparison.plannedLine"),
  })
}

function formatPoint(record: RankBorderTracePoint, metric: RankBorderChartMetric) {
  const time = formatMomentSeconds(record.timestamp)
  if (metric === "rank") {
    return t("rankBorder.result.chartPointRank", { time, value: formatRank(record.rank) })
  }
  if (metric === "speed") {
    return t("rankBorder.result.chartPointSpeed", { time, value: formatPerHour(record.score) })
  }
  return t("rankBorder.result.chartPointScore", { time, value: formatPt(record.score) })
}
</script>

<template>
  <div class="rank-border-detail-charts">
    <TrendChartCard
      v-for="metric in metrics"
      :key="metric.key"
      :title="metric.title"
      :unit-label="metric.unit"
      :svg-class="metric.svgClass"
      :chart="charts[metric.key]"
      :time-ticks="charts.timeTicks"
      :primary-label="primaryLabel"
      :comparison-meta="comparisons"
      :planner-lines="metric.key === 'score' ? charts.plannerLines : []"
      expandable
      :show-tooltip="showTooltip"
      :move-tooltip="moveTooltip"
      :hide-tooltip="hideTooltip"
      @expand="expandedKey = metric.key"
    />
  </div>

  <Dialog :open="expanded != null" @update:open="(open) => !open && (expandedKey = null)">
    <DialogContent size="2xl">
      <DialogHeader>
        <DialogTitle>{{ expanded?.title }}</DialogTitle>
        <DialogDescription>{{ scopeLabel }}</DialogDescription>
      </DialogHeader>
      <DialogBody>
        <TrendChartCard
          v-if="expanded && expandedCharts"
          large
          :title="expanded.title"
          :unit-label="expanded.unit"
          :svg-class="expanded.svgClass"
          :chart="expandedCharts[expanded.key]"
          :time-ticks="expandedCharts.timeTicks"
          :primary-label="primaryLabel"
          :comparison-meta="comparisons"
          :planner-lines="expanded.key === 'score' ? expandedCharts.plannerLines : []"
          :show-tooltip="showTooltip"
          :move-tooltip="moveTooltip"
          :hide-tooltip="hideTooltip"
        />
      </DialogBody>
    </DialogContent>
  </Dialog>
</template>

<style scoped>
.rank-border-detail-charts {
  display: grid;
  min-width: 0;
  grid-template-columns: minmax(0, 1fr);
  gap: 0.75rem;
}

@media (min-width: 900px) {
  .rank-border-detail-charts {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .rank-border-detail-charts > :last-child {
    grid-column: 1 / -1;
  }
}

@media (min-width: 1400px) {
  .rank-border-detail-charts {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }

  .rank-border-detail-charts > :last-child {
    grid-column: auto;
  }
}
</style>
