<script setup lang="ts">
import { computed, watch } from "vue"
import { useI18n } from "vue-i18n"
import { useRoute, useRouter } from "vue-router"
import { toast } from "vue-sonner"
import { ArrowLeft, Download, Link2, RefreshCcw } from "lucide-vue-next"
import { Button } from "@/components/ui/button"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { downloadFile } from "@/lib/download-file"
import ComparisonCenter from "../components/ComparisonCenter.vue"
import DetailCharts from "../components/DetailCharts.vue"
import DetailDashboard from "../components/DetailDashboard.vue"
import DetailHero from "../components/DetailHero.vue"
import DetailHistoryPanel from "../components/DetailHistoryPanel.vue"
import DetailTable from "../components/DetailTable.vue"
import RankBorderTooltip from "../components/RankBorderTooltip.vue"
import {
  DETAIL_COMPARISON_LIMIT,
  useRankBorderDetailPage,
} from "../composables/useRankBorderDetailPage"
import { useRankBorderDetailView } from "../composables/useRankBorderDetailView"
import { useRankBorderMasterData } from "../composables/useRankBorderMasterData"
import { useRankBorderTooltip } from "../composables/useRankBorderTooltip"
import { parseRankBorderDetailQuery } from "../lib/detail-link"
import { HOLDER_LOG_LIMIT } from "../lib/detail-tables"
import { buildRankBorderTraceCsv, rankBorderTraceFileName } from "../lib/export"
import { resolveWorldBloomModeSelection } from "../lib/world-bloom-mode"

const { t } = useI18n()
const route = useRoute()
const router = useRouter()

const params = computed(() => parseRankBorderDetailQuery(route.query))
const masterData = useRankBorderMasterData(
  computed(() => params.value?.region ?? "cn"),
  computed(() => (params.value ? String(params.value.eventId) : null)),
)

// A shared or stale link can name a chapter the event does not have, or ask
// for chapter mode on an event without chapters: once the event's master data
// is known, rewrite it to the default chapter or the total leaderboard.
watch(
  [params, masterData.selectedEvent, masterData.worldBloomCharacterOptions],
  ([value, event, chapters]) => {
    if (!value || value.mode !== "world_bloom") {
      return
    }
    const currentCharacterId = value.worldBloomCharacterId != null ? String(value.worldBloomCharacterId) : null
    const nextSelection = resolveWorldBloomModeSelection(
      { mode: value.mode, worldBloomCharacterId: currentCharacterId },
      event,
      chapters,
    )
    const nextCharacterId = nextSelection.worldBloomCharacterId
    if (nextSelection.mode === value.mode && nextCharacterId === currentCharacterId) {
      return
    }
    const query = { ...route.query }
    if (nextSelection.mode === "world_bloom" && nextCharacterId) {
      query.mode = "world_bloom"
      query.wl = nextCharacterId
    } else {
      delete query.mode
      delete query.wl
    }
    void router.replace({ query })
  },
  { immediate: true },
)

const page = useRankBorderDetailPage(params)
const {
  loading,
  error,
  errorDetail,
  current,
  notRanked,
  activeTrace,
  traceSource,
  canSwitchTraceSource,
  borderTraceLoading,
  hasBorderTrace,
  setTraceSource,
  comparisons,
  issues,
  hasIssues,
  retryIssues,
  addComparisonTarget,
  addComparisonPlayer,
  removeComparison,
  refresh,
} = page

const {
  intervalOptions,
  intervalSeconds,
  selectedWindow,
  eventLabel,
  regionLabel,
  period,
  scopeLabel,
  seatView,
  hasFigures,
  hasChart,
  hero,
  dashboard,
  comparisonRows,
  comparisonTargetOptions,
  charts,
  dailyColumns,
  dailyRows,
  holderColumns,
  holderRows,
} = useRankBorderDetailView(params, page, masterData)

const { tooltip, showTooltip, moveTooltip, hideTooltip } = useRankBorderTooltip()

// --- Comparisons -------------------------------------------------------------

function handleAddTarget(value: string) {
  const separator = value.indexOf(":")
  const kind = value.slice(0, separator)
  const rank = value.slice(separator + 1)
  if (kind !== "rank" && kind !== "line") {
    return
  }

  // The comparison follows the seat (whoever holds it), so it is labelled as
  // the seat rather than after its current occupant.
  reportAddResult(addComparisonTarget(kind, rank, kind === "rank" ? `#${rank}` : `T${rank}`))
}

function handleAddPlayer(input: string) {
  reportAddResult(addComparisonPlayer(input))
}

function reportAddResult(result: ReturnType<typeof addComparisonTarget>) {
  if (result === "limit") {
    toast.warning(t("rankBorder.comparison.limitReached", { max: DETAIL_COMPARISON_LIMIT }))
  } else if (result === "duplicate") {
    toast.info(t("rankBorder.comparison.duplicateTarget"))
  } else if (result === "self") {
    toast.info(t("rankBorder.comparison.selfTarget"))
  } else if (result === "invalid") {
    toast.warning(t("rankBorder.result.invalidLocator"))
  }
}

// --- Page actions ------------------------------------------------------------

function goBack() {
  if (window.history.state?.back) {
    router.back()
    return
  }
  void router.push("/rank-border")
}

async function copyLink() {
  try {
    await navigator.clipboard.writeText(window.location.href)
    toast.success(t("rankBorder.actions.linkCopied"))
  } catch {
  }
}

// The whole trace on the page (the player's, or the seat's when that view is
// on), whatever window the charts are narrowed to.
function exportTrace() {
  const detail = params.value
  const trace = activeTrace.value
  const csv = buildRankBorderTraceCsv({
    headers: {
      time: t("rankBorder.table.latest"),
      timestamp: t("rankBorder.export.timestamp"),
      rank: t("rankBorder.table.rank"),
      score: t("rankBorder.table.score"),
      userId: t("rankBorder.export.userId"),
    },
    trace,
  })
  if (!detail || !csv) {
    return
  }
  const latest = trace.reduce((newest, point) => Math.max(newest, point.timestamp), 0)
  // Until the seat's trace has loaded the page still shows the player's, and
  // the file is named for what it holds.
  const seat = traceSource.value === "border" && hasBorderTrace.value
  downloadFile(rankBorderTraceFileName(detail, detail.target, seat, latest), csv, "text/csv;charset=utf-8")
  toast.success(t("rankBorder.export.done"))
}

function updateInterval(value: unknown) {
  if (typeof value !== "string" || !/^\d+$/.test(value)) {
    return
  }
  void router.replace({ query: { ...route.query, interval: value } })
}
</script>

<template>
  <div class="flex w-full flex-1 flex-col items-center px-1 py-2 sm:px-0 sm:py-4">
    <div class="mx-auto grid w-full max-w-7xl gap-2 sm:gap-3">
      <!-- Page header -->
      <div class="flex flex-wrap items-center gap-2">
        <Button type="button" variant="ghost" size="sm" class="h-8 px-2" @click="goBack">
          <ArrowLeft class="size-4" />
          {{ t("rankBorder.actions.backToList") }}
        </Button>
        <!-- Phones: the event name takes its own full-width line under the actions instead of
             being squeezed to one character between the back button and the controls. -->
        <div v-if="params" class="order-last w-full min-w-0 text-sm text-muted-foreground sm:order-none sm:w-auto sm:flex-1 sm:truncate">
          <span class="font-medium text-foreground">{{ eventLabel }}</span>
          <span v-if="regionLabel"> · {{ regionLabel }}</span>
        </div>
        <div v-else class="min-w-0 flex-1" />

        <div class="ml-auto flex shrink-0 items-center gap-2">
          <Select :model-value="String(intervalSeconds)" :aria-label="t('rankBorder.fields.interval')" @update:model-value="updateInterval">
            <SelectTrigger class="h-8 w-28 text-xs" :aria-label="t('rankBorder.fields.interval')">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem v-for="option in intervalOptions" :key="option.value" :value="option.value">
                {{ option.label }}
              </SelectItem>
            </SelectContent>
          </Select>
          <Button type="button" variant="outline" size="sm" class="h-8" @click="copyLink">
            <Link2 class="size-4" />
            <span class="hidden sm:inline">{{ t("rankBorder.actions.copyLink") }}</span>
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            class="h-8"
            :disabled="activeTrace.length === 0"
            :aria-label="t('rankBorder.actions.export')"
            data-testid="rank-detail-export"
            @click="exportTrace"
          >
            <Download class="size-4" />
            <span class="hidden sm:inline">{{ t("rankBorder.actions.export") }}</span>
          </Button>
          <Button type="button" size="sm" class="h-8" :disabled="loading" @click="refresh(false)">
            <RefreshCcw :class="['size-4', loading ? 'animate-spin' : '']" />
            <span class="hidden sm:inline">{{ t("rankBorder.actions.refresh") }}</span>
          </Button>
        </div>
      </div>

      <!-- Invalid / legacy link: nothing was requested, so say so instead of "not collected yet" -->
      <div v-if="!params" class="grid justify-items-start gap-3 rounded-xl border bg-card p-6 text-sm text-muted-foreground">
        <p>{{ t("rankBorder.result.invalidLink") }}</p>
        <Button as-child variant="outline" size="sm">
          <RouterLink to="/rank-border">
            <ArrowLeft class="size-4" />
            {{ t("rankBorder.result.goToRankBorder") }}
          </RouterLink>
        </Button>
      </div>

      <template v-else>
        <div
          v-if="hasIssues"
          role="status"
          class="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-100"
        >
          <span class="font-medium">{{ t(hasFigures ? "rankBorder.detailIssues.title" : "rankBorder.detailIssues.titleNoData") }}</span>
          <span v-if="issues.overview">{{ t("rankBorder.detailIssues.overview") }}</span>
          <span v-if="issues.comparisons.length > 0">{{ t("rankBorder.detailIssues.comparisons", { names: issues.comparisons.join(", ") }) }}</span>
          <span v-if="issues.realtime">{{ t("rankBorder.detailIssues.realtime") }}</span>
          <Button type="button" variant="outline" size="sm" class="ml-auto h-7" @click="retryIssues">
            <RefreshCcw class="size-3.5" />
            {{ t("rankBorder.detailIssues.retry") }}
          </Button>
        </div>

        <!-- Who the page is about and where they stand -->
        <div
          v-if="error && !current && !notRanked"
          class="rounded-xl border border-destructive/40 bg-destructive/5 p-4 text-sm text-destructive"
        >
          <p>{{ error === "not_found" ? t(params.target.kind === "user" ? "rankBorder.result.userNotFound" : "rankBorder.result.rankNotFound") : error }}</p>
          <p v-if="error !== 'not_found' && errorDetail" class="mt-1 text-xs text-destructive/70">
            {{ t("core.errors.detail", { detail: errorDetail }) }}
          </p>
        </div>
        <DetailHero v-else v-bind="hero">
          <Tabs
            v-if="canSwitchTraceSource"
            :model-value="traceSource"
            @update:model-value="(value) => (value === 'player' || value === 'border') && setTraceSource(value)"
          >
            <!-- Triggers fill the list: 32 px with a mouse, 40 px on touch (the primitive's coarse-pointer minimum). -->
            <TabsList class="h-8">
              <TabsTrigger value="player" class="px-2.5 text-xs">{{ t("rankBorder.sections.playerTracking") }}</TabsTrigger>
              <TabsTrigger value="border" class="px-2.5 text-xs">{{ t("rankBorder.sections.borderTracking") }}</TabsTrigger>
            </TabsList>
          </Tabs>
          <RefreshCcw v-if="borderTraceLoading" class="size-3.5 animate-spin text-muted-foreground" />
          <span class="text-xs text-muted-foreground">
            {{ t(seatView ? "rankBorder.detail.sourceSeat" : "rankBorder.detail.sourcePlayer") }}
          </span>
        </DetailHero>

        <DetailDashboard
          v-if="hasChart"
          v-bind="dashboard"
          :show-tooltip="showTooltip"
          :move-tooltip="moveTooltip"
          :hide-tooltip="hideTooltip"
        />

        <!-- Comparison center -->
        <ComparisonCenter
          :rows="comparisonRows"
          :limit="DETAIL_COMPARISON_LIMIT"
          :can-add="comparisons.length < DETAIL_COMPARISON_LIMIT"
          :target-options="comparisonTargetOptions"
          @add-target="handleAddTarget"
          @add-player="handleAddPlayer"
          @remove="removeComparison"
        />

        <DetailCharts
          v-if="hasChart"
          v-bind="charts"
          :show-tooltip="showTooltip"
          :move-tooltip="moveTooltip"
          :hide-tooltip="hideTooltip"
        />
        <div v-else class="rounded-md border border-dashed p-4 text-sm text-muted-foreground">
          {{ t(loading ? "rankBorder.result.waitingTrace" : "rankBorder.result.emptyTrace") }}
        </div>

        <!-- Heatmap + update log -->
        <DetailHistoryPanel
          :trace="activeTrace"
          :event-start-at="period.startAt"
          :scope-label="scopeLabel"
          :window="selectedWindow"
          :show-tooltip="showTooltip"
          :move-tooltip="moveTooltip"
          :hide-tooltip="hideTooltip"
          @update:window="selectedWindow = $event"
        />

        <!-- Day by day, and who held the seat -->
        <div
          v-if="hasChart && dailyRows.length > 0"
          :class="['grid min-w-0 items-start gap-2 sm:gap-3', holderRows.length > 0 ? 'xl:grid-cols-2' : '']"
        >
          <DetailTable
            :title="t('rankBorder.detail.daily.title')"
            :caption="t('rankBorder.detail.daily.caption')"
            :columns="dailyColumns"
            :rows="dailyRows"
            data-testid="rank-detail-daily"
          />
          <DetailTable
            v-if="holderRows.length > 0"
            :title="t('rankBorder.detail.holderLog.title')"
            :caption="t('rankBorder.detail.holderLog.caption', { count: HOLDER_LOG_LIMIT })"
            :columns="holderColumns"
            :rows="holderRows"
            data-testid="rank-detail-holders"
          />
        </div>
      </template>
    </div>

    <RankBorderTooltip :tooltip="tooltip" />
  </div>
</template>
