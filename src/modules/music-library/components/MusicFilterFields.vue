<script setup lang="ts">
import { computed, ref, useId, watch } from "vue"
import { useI18n } from "vue-i18n"
import type { AcceptableValue } from "reka-ui"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Skeleton } from "@/components/ui/skeleton"
import { Slider } from "@/components/ui/slider"
import { Switch } from "@/components/ui/switch"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import CatalogCharacterPicker from "@/shared/components/catalog/CatalogCharacterPicker.vue"
import CatalogChipsField from "@/shared/components/catalog/CatalogChipsField.vue"
import CatalogInlineError from "@/shared/components/catalog/CatalogInlineError.vue"
import { CATALOG_YEAR_PLACEHOLDER_COUNT, type CatalogFieldOption } from "@/shared/components/catalog/types"
import type { CatalogCharacter, SekaiUnit } from "@/shared/sekai/catalog"
import { isMusicDifficulty } from "@/shared/sekai/indexes/music-difficulties"
import { formatMusicLevel } from "@/shared/sekai/indexes/music-level"
import {
  MUSIC_CHARACTER_FILTER_SCOPES,
  MUSIC_NOTE_COUNT_FILTER_MODES,
  type MusicCharacterFilterScope,
  type MusicNoteCountFilterMode,
} from "@/modules/music-library/lib/music-filter"
import type { MusicDataFilter, MusicQueryState } from "@/modules/music-library/lib/music-query"
import type { CatalogSectionState } from "@/shared/sekai/catalog-section-state"

/**
 * The `/music` filter panel body. Emits typed patches of the page's query
 * state (the URL is the state); the level slider only commits on release so
 * dragging does not churn the address bar.
 *
 * Laid out as two labelled groups of full-width rows rather than a column
 * grid: difficulty scopes both the level range and the note count
 * (`resolveCandidateStats`), so those three belong together and read as one
 * unit, while a grid of unequal-height widgets left ragged baselines and a
 * hole wherever the row ran out of controls. Every row is `muted label +
 * control`, the same rhythm as the other catalog filter panels.
 */
const props = defineProps<{
  state: MusicQueryState
  difficultyOptions: readonly CatalogFieldOption[]
  tagOptions: readonly CatalogFieldOption[]
  categoryOptions: readonly CatalogFieldOption[]
  yearOptions: readonly CatalogFieldOption[]
  characters: readonly CatalogCharacter[]
  unitColorMap: ReadonlyMap<SekaiUnit, string> | null
  levelOptions: readonly number[]
  hasCategories: boolean
  dataState: CatalogSectionState
  failedFilters: ReadonlySet<MusicDataFilter>
}>()

const emit = defineEmits<{
  patch: [next: Partial<MusicQueryState>]
}>()

const { t } = useI18n()
const id = useId()

// --- Difficulty -------------------------------------------------------------

/** Toggle-group value standing in for "no filter", shared by the chip rows. */
const ANY_OPTION = "__any__"

const difficultyModel = computed(() => props.state.diff ?? ANY_OPTION)

function updateDifficulty(value: AcceptableValue | AcceptableValue[] | undefined) {
  // Anything that is not a difficulty — the "all" chip, or deselecting the
  // active one — clears the filter.
  emit("patch", { diff: typeof value === "string" && isMusicDifficulty(value) ? value : null })
}

// --- Level range (two-thumb slider, committed on release) -------------------

// Each thumb moves between levels present in this region.
// Keep a shared link's endpoints visible while loading or after a region switch.
const sliderLevels = computed(() => {
  const levels = new Set(props.levelOptions)
  if (props.state.lvmin != null) levels.add(props.state.lvmin)
  if (props.state.lvmax != null) levels.add(props.state.lvmax)
  return [...levels].sort((a, b) => a - b)
})
const lastStop = computed(() => Math.max(0, sliderLevels.value.length - 1))
const levelModel = ref<number[]>([0, 0])

watch(
  sliderLevels,
  (levels) => {
    levelModel.value = [
      props.state.lvmin == null ? 0 : levels.indexOf(props.state.lvmin),
      props.state.lvmax == null ? lastStop.value : levels.indexOf(props.state.lvmax),
    ]
  },
  { immediate: true },
)

function levelAt(stop: number): string {
  const value = sliderLevels.value[stop]
  return value == null ? "" : formatMusicLevel(value)
}

const levelSummary = computed(() => {
  const [low, high] = levelModel.value
  if (props.state.lvmin == null && props.state.lvmax == null && low === 0 && high === lastStop.value) {
    return t("musicCatalog.filters.levelAny")
  }
  return low === high ? `Lv.${levelAt(low)}` : `Lv.${levelAt(low)}–${levelAt(high)}`
})

function commitLevel(value: number[] | undefined) {
  if (!value || value.length < 2) {
    return
  }
  const low = Math.min(value[0], value[1])
  const high = Math.max(value[0], value[1])
  const min = sliderLevels.value[low]
  const max = sliderLevels.value[high]
  // Reka sorts the thumbs when they cross. Compare the resulting bounds so
  // moving one thumb keeps an explicit endpoint from a shared link intact.
  const range = low !== high
  emit("patch", {
    lvmin: range && low === 0 && min !== props.state.lvmin ? null : min,
    lvmax: range && high === lastStop.value && max !== props.state.lvmax ? null : max,
  })
}

function handleLevelInput(value: number[] | undefined) {
  if (value && value.length >= 2) {
    levelModel.value = [...value]
  }
}

// --- Note count -------------------------------------------------------------

function updateNoteMode(value: AcceptableValue | AcceptableValue[] | undefined) {
  const mode = (MUSIC_NOTE_COUNT_FILTER_MODES as readonly string[]).includes(String(value))
    ? (value as MusicNoteCountFilterMode)
    : "exact"
  emit("patch", { notes: { ...props.state.notes, mode } })
}

function parseCount(raw: string): number | null {
  const trimmed = raw.trim()
  if (!/^\d+$/.test(trimmed)) {
    return null
  }
  const parsed = Number(trimmed)
  return parsed >= 1 ? parsed : null
}

function updateNoteField(field: "exact" | "min" | "max", event: Event) {
  const raw = (event.target as HTMLInputElement).value
  emit("patch", { notes: { ...props.state.notes, [field]: parseCount(raw) } })
}

// --- Year -------------------------------------------------------------------

const yearModel = computed(() => (props.state.year == null ? ANY_OPTION : String(props.state.year)))
// Chip-sized placeholders hold the row's height until the dump arrives, so
// the panel below does not jump when the years render.
const yearPlaceholders = computed(() => (props.yearOptions.length === 0 ? CATALOG_YEAR_PLACEHOLDER_COUNT : 0))

function updateYear(value: AcceptableValue | AcceptableValue[] | undefined) {
  // The "all" chip, and deselecting the active year, both clear the filter.
  const parsed = typeof value === "string" ? Number(value) : Number.NaN
  emit("patch", { year: Number.isInteger(parsed) ? parsed : null })
}

// --- Character + scope ------------------------------------------------------

const pickerModel = computed<number[]>({
  get: () => props.state.chars,
  set: (ids) => {
    // The scope only qualifies a character pick; it resets with the last one.
    emit("patch", ids.length === 0 ? { chars: ids, scope: "any" } : { chars: ids })
  },
})

function updateScope(value: AcceptableValue | AcceptableValue[] | undefined) {
  if (typeof value === "string" && (MUSIC_CHARACTER_FILTER_SCOPES as readonly string[]).includes(value)) {
    emit("patch", { scope: value as MusicCharacterFilterScope })
  }
}
</script>
<template>
  <!-- Chart: difficulty scopes the level and note-count filters below it. -->
  <div class="grid gap-3" role="group" :aria-labelledby="`${id}-chart-group`">
    <p :id="`${id}-chart-group`" class="text-xs font-semibold text-foreground">
      {{ t("musicCatalog.filters.chartGroup") }}
    </p>

    <div class="flex flex-wrap items-center gap-1.5">
      <p :id="`${id}-difficulty-label`" class="mr-1 min-w-14 text-xs font-medium text-muted-foreground">
        {{ t("musicLibrary.list.filters.difficulty") }}
      </p>
      <ToggleGroup
        type="single"
        variant="chip"
        size="sm"
        :model-value="difficultyModel"
        :aria-labelledby="`${id}-difficulty-label`"
        @update:model-value="updateDifficulty"
      >
        <ToggleGroupItem :value="ANY_OPTION">
          {{ t("musicLibrary.list.filters.difficultyAll") }}
        </ToggleGroupItem>
        <ToggleGroupItem v-for="option in difficultyOptions" :key="option.value" :value="option.value">
          <span
            v-if="option.color"
            class="size-2.5 shrink-0 rounded-full"
            :style="{ backgroundColor: option.color }"
            aria-hidden="true"
          />
          {{ option.label }}
        </ToggleGroupItem>
      </ToggleGroup>
    </div>

    <!-- One field per line, every label in the same column: the controls
         start on one edge all the way down the panel. -->
    <div class="contents">
      <div class="flex w-full min-w-0 flex-wrap items-center gap-x-3 gap-y-2">
        <p :id="`${id}-level-label`" class="mr-1 min-w-14 text-xs font-medium text-muted-foreground">
          {{ t("musicLibrary.list.filters.level") }}
        </p>
        <!-- Capped: a slider stretched over the whole panel is unreadable. -->
        <div class="flex min-w-40 flex-1 items-center gap-3 sm:max-w-64">
          <Slider
            :model-value="levelModel"
            :min="0"
            :max="Math.max(1, lastStop)"
            :disabled="lastStop === 0"
            :value-text="levelAt"
            :step="1"
            :min-steps-between-thumbs="0"
            :aria-labelledby="`${id}-level-label`"
            class="flex-1"
            @update:model-value="handleLevelInput"
            @value-commit="commitLevel"
          />
          <span class="shrink-0 text-xs text-muted-foreground tabular-nums">{{ levelSummary }}</span>
        </div>
      </div>

      <div class="flex flex-wrap items-center gap-x-8 gap-y-3">
      <div class="flex flex-wrap items-center gap-x-3 gap-y-2">
        <p :id="`${id}-notes-label`" class="mr-1 min-w-14 text-xs font-medium text-muted-foreground">
          {{ t("musicLibrary.list.filters.noteCount") }}
        </p>
        <ToggleGroup
          type="single"
          variant="segment"
          size="sm"
          :model-value="state.notes.mode"
          :aria-labelledby="`${id}-notes-label`"
          class="shrink-0"
          @update:model-value="updateNoteMode"
        >
          <ToggleGroupItem v-for="mode in MUSIC_NOTE_COUNT_FILTER_MODES" :key="mode" :value="mode">
            {{ t(`musicLibrary.list.filters.noteCountMode.${mode}`) }}
          </ToggleGroupItem>
        </ToggleGroup>
        <Input
          v-if="state.notes.mode === 'exact'"
          type="number"
          min="1"
          inputmode="numeric"
          class="h-8 w-28"
          :model-value="state.notes.exact ?? ''"
          :placeholder="t('musicLibrary.list.filters.noteCountExactPlaceholder')"
          :aria-label="t('musicLibrary.list.filters.noteCountExactPlaceholder')"
          @input="updateNoteField('exact', $event)"
        />
        <template v-else>
          <Input
            type="number"
            min="1"
            inputmode="numeric"
            class="h-8 w-24"
            :model-value="state.notes.min ?? ''"
            :placeholder="t('musicLibrary.list.filters.noteCountMin')"
            :aria-label="t('musicLibrary.list.filters.noteCountMin')"
            @input="updateNoteField('min', $event)"
          />
          <span class="text-xs text-muted-foreground">–</span>
          <Input
            type="number"
            min="1"
            inputmode="numeric"
            class="h-8 w-24"
            :model-value="state.notes.max ?? ''"
            :placeholder="t('musicLibrary.list.filters.noteCountMax')"
            :aria-label="t('musicLibrary.list.filters.noteCountMax')"
            @input="updateNoteField('max', $event)"
          />
        </template>
      </div>

      <div class="flex items-center gap-2">
        <Switch
          :id="`${id}-append`"
          :model-value="state.append"
          @update:model-value="emit('patch', { append: $event })"
        />
        <Label :for="`${id}-append`" class="cursor-pointer text-xs font-normal text-muted-foreground">
          {{ t("musicCatalog.filters.appendOnly") }}
        </Label>
      </div>
      </div>
    </div>
  </div>

  <!-- Song: what the track is, rather than how it plays. -->
  <div class="grid gap-3 border-t pt-4" role="group" :aria-labelledby="`${id}-song-group`">
    <p :id="`${id}-song-group`" class="text-xs font-semibold text-foreground">
      {{ t("musicCatalog.filters.songGroup") }}
    </p>

    <CatalogChipsField
      :model-value="state.tags"
      :label="t('musicLibrary.list.filters.tag')"
      :options="tagOptions"
      compact
      @update:model-value="emit('patch', { tags: $event })"
    />

    <div class="contents">
      <!-- Chips, not a select: the years come from the dump like every other
           option here, and a lone select left the row stubby. -->
      <div class="flex flex-wrap items-center gap-1.5">
        <p :id="`${id}-year-label`" class="mr-1 min-w-14 text-xs font-medium text-muted-foreground">
          {{ t("musicLibrary.list.filters.year") }}
        </p>
        <ToggleGroup
          type="single"
          variant="chip"
          size="sm"
          :model-value="yearModel"
          :aria-labelledby="`${id}-year-label`"
          @update:model-value="updateYear"
        >
          <ToggleGroupItem :value="ANY_OPTION">{{ t("catalog.year.all") }}</ToggleGroupItem>
          <ToggleGroupItem v-for="option in yearOptions" :key="option.value" :value="option.value">
            {{ option.label }}
          </ToggleGroupItem>
          <Skeleton v-for="index in yearPlaceholders" :key="`placeholder-${index}`" class="h-7 w-12 rounded-full" aria-hidden="true" />
        </ToggleGroup>
      </div>

      <CatalogChipsField
        v-if="hasCategories && categoryOptions.length > 0"
        :model-value="state.mv"
        :label="t('musicCatalog.filters.mvType')"
        :options="categoryOptions"
        compact
        @update:model-value="emit('patch', { mv: $event })"
      />
    </div>

    <CatalogCharacterPicker
      v-model="pickerModel"
      :label="t('musicLibrary.list.filters.character')"
      :characters="characters"
      :unit-color-map="unitColorMap"
      :disabled="failedFilters.has('singers')"
    >
      <!-- Trails the avatars. The scope only exists once a character is picked. -->
      <template v-if="state.chars.length > 0">
        <p :id="`${id}-scope-label`" class="ml-3 text-xs font-medium text-muted-foreground">
          {{ t("musicCatalog.filters.scope") }}
        </p>
        <ToggleGroup
          type="single"
          variant="segment"
          size="sm"
          :model-value="state.scope"
          :aria-labelledby="`${id}-scope-label`"
          @update:model-value="updateScope"
        >
          <ToggleGroupItem v-for="scope in MUSIC_CHARACTER_FILTER_SCOPES" :key="scope" :value="scope">
            {{ t(`musicLibrary.list.filters.characterScope.${scope}`) }}
          </ToggleGroupItem>
        </ToggleGroup>
      </template>
    </CatalogCharacterPicker>

    <CatalogInlineError :state="dataState" :message="t('catalog.filters.loadError')" />
  </div>
</template>
