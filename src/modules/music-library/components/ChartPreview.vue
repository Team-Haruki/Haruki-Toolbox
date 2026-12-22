<script setup lang="ts">
import { computed, ref, shallowRef, watch } from "vue"
import { useI18n } from "vue-i18n"
import { LucideDownload, LucideLoader2, LucideRefreshCcw } from "lucide-vue-next"
import { toast } from "vue-sonner"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { downloadFile } from "@/lib/download-file"
import type { SekaiRegion } from "@/types"
import type { SekaiAssetEndpointPreference } from "@/shared/sekai/types"
import { MUSIC_DIFFICULTIES, resolveMusicDifficultyChipClass, type MusicDifficulty } from "@/shared/sekai/indexes/music-difficulties"
import { MUSIC_SCORE_TIMEOUT_MS, resolveMusicScoreUrl } from "../lib/music-bpm"
import { renderChartPng } from "../lib/chart-image"
import { fillChartPictures } from "../lib/chart-pictures"
import { renderChartSvg } from "../lib/chart-preview"
import { parseDynamicChart, type DynamicChart } from "../lib/chart-dynamic"
import type { MusicLibraryEntry } from "@/shared/sekai/indexes/music-data"
import { musicLevelLabel } from "@/shared/sekai/indexes/music-level"
import DynamicChartPreview from "./DynamicChartPreview.vue"

const props = defineProps<{
  entry: MusicLibraryEntry
  region: SekaiRegion
  preference: SekaiAssetEndpointPreference
  jacketUrl: string | null
  audioUrl: string | null
}>()

const { t } = useI18n()

type PreviewMode = "dynamic" | "static"

const mode = ref<PreviewMode>("dynamic")

function handleModeChange(value: unknown) {
  if (value === "dynamic" || value === "static") {
    mode.value = value
  }
}

const availableDifficulties = computed(() =>
  MUSIC_DIFFICULTIES.filter((difficulty) => props.entry.difficulties[difficulty] != null),
)

const selectedDifficulty = ref<MusicDifficulty | null>(null)
const selectedLevel = computed(() => selectedDifficulty.value == null
  ? null
  : musicLevelLabel(props.entry.difficulties[selectedDifficulty.value]))

watch(availableDifficulties, (difficulties) => {
  if (selectedDifficulty.value == null || !difficulties.includes(selectedDifficulty.value)) {
    selectedDifficulty.value = difficulties.includes("master") ? "master" : difficulties.at(-1) ?? null
  }
}, { immediate: true })

const status = ref<"idle" | "loading" | "error" | "ready">("idle")
const svgMarkup = ref<string | null>(null)
const dynamicChart = shallowRef<DynamicChart | null>(null)
const svgHost = ref<HTMLDivElement | null>(null)

const susCache = new Map<string, string>()
const svgCache = new Map<string, string>()
const chartCache = new Map<string, DynamicChart>()
let loadToken = 0

function cacheKey(difficulty: MusicDifficulty): string {
  return `${props.region}:${props.entry.id}:${difficulty}`
}

async function fetchSus(difficulty: MusicDifficulty): Promise<string> {
  const key = cacheKey(difficulty)
  const cached = susCache.get(key)
  if (cached != null) {
    return cached
  }

  const url = resolveMusicScoreUrl(props.region, props.entry.id, difficulty, props.preference)
  if (url == null) {
    throw new Error("no chart url")
  }

  const response = await fetch(url, { signal: AbortSignal.timeout(MUSIC_SCORE_TIMEOUT_MS) })
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`)
  }

  const sus = await response.text()
  susCache.set(key, sus)
  return sus
}

async function loadPreview() {
  const difficulty = selectedDifficulty.value
  if (difficulty == null) {
    status.value = "idle"
    svgMarkup.value = null
    dynamicChart.value = null
    return
  }

  const token = ++loadToken
  const targetMode = mode.value
  const key = targetMode === "static" ? `${cacheKey(difficulty)}:${selectedLevel.value}` : cacheKey(difficulty)

  if (targetMode === "dynamic") {
    const cached = chartCache.get(key)
    if (cached != null) {
      dynamicChart.value = cached
      status.value = "ready"
      return
    }
  } else {
    const cached = svgCache.get(key)
    if (cached != null) {
      svgMarkup.value = cached
      status.value = "ready"
      return
    }
  }

  status.value = "loading"
  svgMarkup.value = null
  try {
    const sus = await fetchSus(difficulty)
    if (token !== loadToken) {
      return
    }

    if (targetMode === "dynamic") {
      const chart = parseDynamicChart(sus)
      chartCache.set(key, chart)
      dynamicChart.value = chart
    } else {
      const svg = await renderChartSvg({
        sus,
        title: props.entry.title,
        artist: props.entry.composer,
        difficulty,
        playLevel: selectedLevel.value,
        musicId: props.entry.id,
      })
      if (token !== loadToken) {
        return
      }

      svgCache.set(key, svg)
      svgMarkup.value = svg
    }

    status.value = "ready"
  } catch {
    if (token === loadToken) {
      status.value = "error"
    }
  }
}

watch([mode, selectedDifficulty, selectedLevel, () => props.entry.id, () => props.region], () => {
  void loadPreview()
}, { immediate: true })

// Charts render at full size (often 5000+ px wide); fit-to-height keeps them
// browsable and the zoom slider restores detail on demand.
type StaticZoom = "fit" | "custom"
const staticZoom = ref<StaticZoom>("fit")
const zoomPercent = ref(50)
const STATIC_FIT_HEIGHT = 520

// The chart lives in a shadow root: its stylesheet uses plain class names
// (`.title`, `.background`, `.lane`…) that would otherwise apply to the whole
// page, and the page's own CSS would reach into the chart.
function chartRoot(host: HTMLElement): ShadowRoot {
  return host.shadowRoot ?? host.attachShadow({ mode: "open" })
}

function shownChart(): SVGSVGElement | null {
  return svgHost.value ? chartRoot(svgHost.value).querySelector("svg") : null
}

function applyStaticZoom() {
  const svg = shownChart()
  if (svg == null) {
    return
  }
  svg.style.display = "block"
  svg.style.maxWidth = "none"

  const width = Number(svg.getAttribute("width"))
  const height = Number(svg.getAttribute("height"))
  if (width > 0 && height > 0 && !svg.getAttribute("viewBox")) {
    svg.setAttribute("viewBox", `0 0 ${width} ${height}`)
  }

  if (staticZoom.value === "fit") {
    svg.style.height = `${STATIC_FIT_HEIGHT}px`
    svg.style.width = "auto"
  } else {
    svg.style.width = `${Math.round(width * zoomPercent.value / 100)}px`
    svg.style.height = "auto"
  }
}

function handleZoomInput(event: Event) {
  const value = Number((event.target as HTMLInputElement).value)
  if (Number.isFinite(value)) {
    zoomPercent.value = Math.min(100, Math.max(10, value))
    staticZoom.value = "custom"
  }
}

/** Settles when every picture of the shown chart has arrived or failed. */
let chartPictures: Promise<void> = Promise.resolve()

// Inline in the DOM, so that the pictures can be put in as they arrive.
watch([svgMarkup, svgHost], ([markup, host]) => {
  if (host != null) {
    chartRoot(host).innerHTML = markup ?? ""
    applyStaticZoom()
    const svg = shownChart()
    chartPictures = svg ? fillChartPictures(svg, props) : Promise.resolve()
  }
})

watch([staticZoom, zoomPercent], () => {
  applyStaticZoom()
})

const saving = ref(false)

async function saveStaticChart() {
  const svg = shownChart()
  if (svg == null || saving.value) {
    return
  }
  const name = `chart_${String(props.entry.id).padStart(4, "0")}_${selectedDifficulty.value}.png`
  saving.value = true
  try {
    await chartPictures
    downloadFile(name, await renderChartPng(svg), "image/png")
  } catch (error) {
    console.error("the chart could not be saved", error)
    toast.error(t("musicLibrary.detail.chartPreview.saveError"))
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <div class="flex flex-col gap-3">
    <div class="flex flex-wrap items-center justify-between gap-2">
      <div class="flex flex-wrap items-center gap-1.5">
        <!-- The shared tinted chip; the active one carries a ring in its hue. -->
        <button
          v-for="difficulty in availableDifficulties"
          :key="difficulty"
          type="button"
          :class="[
            resolveMusicDifficultyChipClass(difficulty),
            'min-h-7 min-w-22 justify-center px-2.5 text-center transition-opacity pointer-coarse:min-h-10 pointer-coarse:px-3',
            selectedDifficulty === difficulty ? 'ring-2 ring-current' : 'opacity-50 hover:opacity-80',
          ]"
          :aria-pressed="selectedDifficulty === difficulty"
          @click="selectedDifficulty = difficulty"
        >
          {{ t(`musicLibrary.difficulty.${difficulty}`) }}
        </button>
      </div>
      <Tabs :model-value="mode" @update:model-value="handleModeChange">
        <TabsList class="h-8">
          <TabsTrigger value="dynamic" class="text-xs">
            {{ t("musicLibrary.detail.chartPreview.modeDynamic") }}
          </TabsTrigger>
          <TabsTrigger value="static" class="text-xs">
            {{ t("musicLibrary.detail.chartPreview.modeStatic") }}
          </TabsTrigger>
        </TabsList>
      </Tabs>
    </div>

    <Skeleton v-if="status === 'loading'" class="h-96 w-full rounded-md" />
    <div
      v-else-if="status === 'error'"
      class="flex flex-col items-center gap-3 rounded-md border border-dashed p-10 text-center"
    >
      <p class="text-sm text-muted-foreground">{{ t("musicLibrary.detail.chartPreview.loadError") }}</p>
      <Button variant="outline" size="sm" @click="loadPreview">
        <LucideRefreshCcw class="mr-1 size-4" /> {{ t("musicLibrary.detail.chartPreview.retry") }}
      </Button>
    </div>
    <template v-else-if="status === 'ready'">
      <DynamicChartPreview
        v-if="mode === 'dynamic' && dynamicChart != null"
        :chart="dynamicChart"
        :audio-url="audioUrl"
        :filler-sec="entry.fillerSec ?? 0"
      />
      <div v-else-if="mode === 'static'" class="flex flex-col gap-2">
        <div class="flex flex-wrap items-center gap-2">
          <button
            type="button"
            :class="[
              'rounded-full border px-2.5 py-0.5 text-xs transition-colors',
              staticZoom === 'fit'
                ? 'border-primary bg-primary text-primary-foreground'
                : 'border-border text-muted-foreground hover:bg-muted',
            ]"
            :aria-pressed="staticZoom === 'fit'"
            @click="staticZoom = 'fit'"
          >
            {{ t("musicLibrary.detail.chartPreview.zoomFit") }}
          </button>
          <input
            type="range"
            class="w-40 accent-primary"
            :min="10"
            :max="100"
            :step="5"
            :value="zoomPercent"
            :aria-label="t('musicLibrary.detail.chartPreview.zoom')"
            @input="handleZoomInput"
          >
          <span
            :class="[
              'w-10 text-xs tabular-nums',
              staticZoom === 'custom' ? 'font-semibold' : 'text-muted-foreground',
            ]"
          >
            {{ zoomPercent }}%
          </span>
          <Button variant="outline" size="sm" class="ml-auto" :disabled="saving" @click="saveStaticChart">
            <LucideLoader2 v-if="saving" class="size-4 animate-spin" aria-hidden="true" />
            <LucideDownload v-else class="size-4" aria-hidden="true" />
            {{ t("musicLibrary.detail.chartPreview.save") }}
          </Button>
        </div>
        <div class="overflow-x-auto rounded-md border bg-black" data-testid="chart-static">
          <div ref="svgHost" class="mx-auto w-fit" />
        </div>
      </div>
    </template>
  </div>
</template>
