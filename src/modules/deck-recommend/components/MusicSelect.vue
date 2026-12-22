<script setup lang="ts">
import { computed, ref, toRef, useId, watch } from "vue"
import type { AcceptableValue } from "reka-ui"
import { useI18n } from "vue-i18n"
import { ChevronsUpDown } from "lucide-vue-next"
import type { SekaiRegion } from "@/types"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import CatalogChipsField from "@/shared/components/catalog/CatalogChipsField.vue"
import CatalogFilterPanel from "@/shared/components/catalog/CatalogFilterPanel.vue"
import CatalogSearchField from "@/shared/components/catalog/CatalogSearchField.vue"
import CatalogSelectField from "@/shared/components/catalog/CatalogSelectField.vue"
import type { CatalogFieldOption } from "@/shared/components/catalog/types"
import { useMusicAliasMatches } from "@/shared/sekai/music-alias"
import { useUnreleasedContentDisplay } from "@/shared/sekai/unreleased"
import { useSettingsStore } from "@/shared/stores/settings"
import { handleSekaiImageError } from "@/shared/sekai/image-recovery"
import MusicJacket from "@/modules/music-library/components/MusicJacket.vue"
import {
  MUSIC_CHARACTER_FILTER_SCOPES,
  MUSIC_SORT_KEYS,
  createDefaultMusicLibraryFilter,
  excludeUnreleasedMusicEntries,
  filterMusicEntries,
  isMusicEntryUnreleased,
  sortMusicEntries,
  type MusicCharacterFilterScope,
  type MusicLibraryFilter,
  type MusicSortDirection,
  type MusicSortKey,
} from "@/modules/music-library/lib/music-filter"
import {
  MUSIC_DIFFICULTIES,
  MUSIC_DIFFICULTY_COLORS,
  isMusicDifficulty,
  resolveMusicDifficultyChipClass,
  type MusicDifficulty,
} from "@/shared/sekai/indexes/music-difficulties"
import { resolveMusicJacketUrl } from "@/shared/sekai/indexes/music-assets"
import { resolveMusicTagLabelKey } from "@/modules/music-library/lib/music-labels"
import { useMusicLibraryList } from "@/modules/music-library/composables/useMusicLibraryList"
import type { MusicLibraryEntry } from "@/shared/sekai/indexes/music-data"

const props = defineProps<{
  modelValue: string | null
  /** Optional — omit (with `hideDifficulty`) when only the song matters. */
  difficultyValue?: string | null
  region: SekaiRegion
  disabled?: boolean
  /** Render only the song picker; hides the difficulty selector entirely. */
  hideDifficulty?: boolean
}>()

const emit = defineEmits<{
  "update:modelValue": [value: string | null]
  "update:difficultyValue": [value: string | null]
}>()

const { t, te } = useI18n()
const fieldId = useId()
const difficultyId = `${fieldId}-difficulty`
const difficultyLabelId = `${difficultyId}-label`
const characterId = `${fieldId}-character`
const characterLabelId = `${characterId}-label`
const characterScopeId = `${fieldId}-character-scope`
const characterScopeLabelId = `${characterScopeId}-label`
const sortId = `${fieldId}-sort`
const sortLabelId = `${sortId}-label`
const sortDirectionId = `${fieldId}-sort-direction`
const sortDirectionLabelId = `${sortDirectionId}-label`
const settingsStore = useSettingsStore()
const regionRef = toRef(props, "region")
const { hideUnreleased, blurUnreleased } = useUnreleasedContentDisplay()
const {
  entries,
  characterMap,
  musicEventBoxes,
  musicVocalCharacters,
  tagOptions,
  yearOptions,
  loading,
} = useMusicLibraryList(regionRef)

const open = ref(false)

// Catalog-grade filters, mirroring the music library list.
const search = ref("")
const { matchedIds: aliasMatchedIds, pending: aliasPending } = useMusicAliasMatches(search)
const filterDifficulty = ref<MusicDifficulty | null>(null)
const levelMin = ref<number | undefined>(undefined)
const levelMax = ref<number | undefined>(undefined)
const selectedTags = ref<string[]>([])
const selectedYear = ref<number | null>(null)
const filterCharacterId = ref<number | null>(null)
const characterScope = ref<MusicCharacterFilterScope>("any")
const sortKey = ref<MusicSortKey>("publishedAt")
const sortDirection = ref<MusicSortDirection>("desc")

const filter = computed<MusicLibraryFilter>(() => ({
  ...createDefaultMusicLibraryFilter(),
  search: search.value,
  difficulty: filterDifficulty.value,
  levelMin: toNullableNumber(levelMin.value),
  levelMax: toNullableNumber(levelMax.value),
  tags: selectedTags.value,
  year: selectedYear.value,
  characterId: filterCharacterId.value,
  characterScope: characterScope.value,
}))

const visibleEntries = computed(() => {
  const filtered = filterMusicEntries(entries.value, filter.value, {
    eventBoxes: musicEventBoxes.value,
    vocalCharacters: musicVocalCharacters.value,
    aliasMatchedIds: aliasMatchedIds.value,
  })
  return sortMusicEntries(
    hideUnreleased.value ? excludeUnreleasedMusicEntries(filtered) : filtered,
    sortKey.value,
    sortDirection.value,
    filterDifficulty.value,
  )
})

// Render the grid incrementally: mounting all ~600 jacket components at once
// blocks the main thread during the dialog open animation. We start with a small
// batch and grow it as the user scrolls near the end.
const RENDER_BATCH = 48
const renderLimit = ref(RENDER_BATCH)
const renderedEntries = computed(() => visibleEntries.value.slice(0, renderLimit.value))
const hasMoreEntries = computed(() => renderLimit.value < visibleEntries.value.length)

function growRenderLimit() {
  if (hasMoreEntries.value) {
    renderLimit.value = Math.min(renderLimit.value + RENDER_BATCH, visibleEntries.value.length)
  }
}

function handleListScroll(event: Event) {
  const el = event.target as HTMLElement
  if (el.scrollHeight - el.scrollTop - el.clientHeight < 800) {
    growRenderLimit()
  }
}

// Reset back to the first batch whenever the dialog reopens or the result set changes.
watch(open, (isOpen) => {
  if (isOpen) {
    renderLimit.value = RENDER_BATCH
  }
})
watch(visibleEntries, () => {
  renderLimit.value = RENDER_BATCH
})

const entryById = computed(() => new Map(entries.value.map((entry) => [entry.id, entry])))
const selectedEntry = computed(() => {
  const id = props.modelValue != null ? Number(props.modelValue) : null
  return id != null && Number.isFinite(id) ? entryById.value.get(id) ?? null : null
})

const difficultyOptions = computed(() => {
  const entry = selectedEntry.value
  if (entry == null) {
    return []
  }

  return MUSIC_DIFFICULTIES
    .filter((difficulty) => entry.difficulties[difficulty] != null)
    .map((difficulty) => ({
      value: difficulty,
      label: difficultyLabel(difficulty),
      playLevel: entry.difficulties[difficulty]?.playLevel ?? null,
      color: MUSIC_DIFFICULTY_COLORS[difficulty],
    }))
})

const selectedDifficultyOption = computed(() =>
  difficultyOptions.value.find((option) => option.value === props.difficultyValue) ?? null,
)

const difficultyFieldOptions = computed<CatalogFieldOption[]>(() =>
  MUSIC_DIFFICULTIES.map((difficulty) => ({
    value: difficulty,
    label: difficultyLabel(difficulty),
    color: MUSIC_DIFFICULTY_COLORS[difficulty],
  })),
)

const tagFieldOptions = computed<CatalogFieldOption[]>(() =>
  tagOptions.value.map((tag) => ({ value: tag, label: tagLabel(tag) })),
)

const characterFieldOptions = computed<CatalogFieldOption[]>(() =>
  [...characterMap.value.values()]
    .sort((a, b) => a.id - b.id)
    .map((character) => ({
      value: String(character.id),
      label: character.name,
      iconUrl: character.iconUrl,
    })),
)

const yearFieldOptions = computed<CatalogFieldOption[]>(() =>
  yearOptions.value.map((year) => ({ value: String(year), label: String(year) })),
)

function selectEntry(entry: MusicLibraryEntry, difficulty?: MusicDifficulty) {
  emit("update:modelValue", String(entry.id))
  // Keep the current difficulty when the newly picked music also has it.
  const current = props.difficultyValue
  const preserved = difficulty
    ?? (isMusicDifficulty(current) && entry.difficulties[current] != null ? current : null)
  emit("update:difficultyValue", preserved)
  open.value = false
}

function handleDifficultyUpdate(value: AcceptableValue) {
  emit("update:difficultyValue", typeof value === "string" && value ? value : null)
}

const activeFilterCount = computed(() => [
  filterDifficulty.value != null,
  typeof levelMin.value === "number" || typeof levelMax.value === "number",
  filterCharacterId.value != null,
  selectedTags.value.length > 0,
  selectedYear.value != null,
].filter(Boolean).length)

function resetFilters() {
  search.value = ""
  filterDifficulty.value = null
  levelMin.value = undefined
  levelMax.value = undefined
  selectedTags.value = []
  selectedYear.value = null
  filterCharacterId.value = null
  characterScope.value = "any"
  sortKey.value = "publishedAt"
  sortDirection.value = "desc"
}

function updateFilterDifficulty(value: string | null) {
  filterDifficulty.value = value != null && isMusicDifficulty(value) ? value : null
}

function updateYear(value: string | null) {
  const parsed = value != null ? Number(value) : null
  selectedYear.value = parsed != null && Number.isInteger(parsed) ? parsed : null
}

function updateCharacter(value: string | null) {
  const parsed = value != null ? Number(value) : null
  filterCharacterId.value = parsed != null && Number.isInteger(parsed) ? parsed : null
}

function updateCharacterScope(value: AcceptableValue) {
  characterScope.value = typeof value === "string"
    && (MUSIC_CHARACTER_FILTER_SCOPES as readonly string[]).includes(value)
    ? value as MusicCharacterFilterScope
    : "any"
}

function updateSortKey(value: string | null) {
  if (value != null && (MUSIC_SORT_KEYS as readonly string[]).includes(value)) {
    sortKey.value = value as MusicSortKey
  }
}

function updateSortDirection(value: AcceptableValue) {
  sortDirection.value = value === "asc" ? "asc" : "desc"
}

function jacketUrl(entry: MusicLibraryEntry): string | null {
  return resolveMusicJacketUrl(props.region, entry.assetbundleName, settingsStore.currentAssetEndpoint)
}

function entryDifficultyBadges(entry: MusicLibraryEntry) {
  return MUSIC_DIFFICULTIES
    .filter((difficulty) => entry.difficulties[difficulty] != null)
    .map((difficulty) => ({
      difficulty,
      color: MUSIC_DIFFICULTY_COLORS[difficulty],
      playLevel: entry.difficulties[difficulty]?.playLevel ?? null,
    }))
}

function difficultyLabel(difficulty: MusicDifficulty): string {
  return t(`musicLibrary.difficulty.${difficulty}`)
}

function tagLabel(tag: string): string {
  const key = resolveMusicTagLabelKey(tag)
  return key && te(key) ? t(key) : tag
}

function toNullableNumber(value: number | string | undefined | null): number | null {
  if (value == null || String(value).trim() === "") {
    return null
  }

  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : null
}
</script>

<template>
  <div class="@container min-w-0">
    <div class="grid min-w-0 grid-cols-1 gap-3" :class="props.hideDifficulty ? '' : '@[20rem]:grid-cols-[minmax(0,1fr)_auto]'">
      <Button
        type="button"
        variant="outline"
        class="h-auto min-h-9 min-w-0 w-full justify-between gap-2 px-2.5 py-1.5 font-normal"
        :disabled="props.disabled || loading"
        @click="open = true"
      >
        <span v-if="selectedEntry" class="flex min-w-0 items-center gap-2">
          <MusicJacket
            :url="jacketUrl(selectedEntry)"
            :alt="selectedEntry.title"
            class="size-8 shrink-0 rounded"
          />
          <span class="min-w-0 text-left">
            <span class="block truncate text-sm">{{ selectedEntry.title }}</span>
            <span class="block text-xs text-muted-foreground">#{{ selectedEntry.id }}</span>
          </span>
        </span>
        <span v-else class="truncate text-sm text-muted-foreground">
          {{ loading ? t("deckRecommend.select.loading") : t("deckRecommend.form.musicPlaceholder") }}
        </span>
        <ChevronsUpDown class="size-4 shrink-0 text-muted-foreground" />
      </Button>

      <Label v-if="!props.hideDifficulty" :id="difficultyLabelId" :for="difficultyId" class="sr-only">
        {{ t("deckRecommend.form.difficultyPlaceholder") }}
      </Label>
      <Select
        v-if="!props.hideDifficulty"
        :id="difficultyId"
        :model-value="props.difficultyValue ?? ''"
        :disabled="props.disabled || !props.modelValue || difficultyOptions.length === 0"
        @update:model-value="handleDifficultyUpdate"
      >
        <SelectTrigger class="w-full py-1.5 @[20rem]:!h-full @[20rem]:min-h-9" :aria-labelledby="difficultyLabelId">
          <span
            v-if="selectedDifficultyOption"
            class="flex flex-row items-center gap-1.5 @[20rem]:flex-col @[20rem]:items-start @[20rem]:gap-1"
          >
            <span :class="[resolveMusicDifficultyChipClass(selectedDifficultyOption.value), 'px-1.5 py-0.5']">
              {{ selectedDifficultyOption.label }}
            </span>
            <span class="text-[11px] leading-none tabular-nums text-muted-foreground">
              Lv.{{ selectedDifficultyOption.playLevel ?? "?" }}
            </span>
          </span>
          <span v-else class="text-sm text-muted-foreground">
            {{ t("deckRecommend.form.difficultyPlaceholder") }}
          </span>
        </SelectTrigger>
        <SelectContent>
          <SelectItem v-for="option in difficultyOptions" :key="option.value" :value="option.value">
            <span class="flex items-center gap-2">
              <span :class="[resolveMusicDifficultyChipClass(option.value), 'px-1.5 py-0.5']">
                {{ option.label }}
              </span>
              <span class="text-xs tabular-nums text-muted-foreground">
                Lv.{{ option.playLevel ?? "?" }}
              </span>
            </span>
          </SelectItem>
        </SelectContent>
      </Select>
    </div>

    <Dialog v-model:open="open">
      <DialogContent size="xl" tall :description="t('musicLibrary.list.filters.searchPlaceholder')">
        <DialogHeader>
          <DialogTitle>{{ t("deckRecommend.picker.musicDialogTitle") }}</DialogTitle>
        </DialogHeader>

        <!-- The search stays put while the list scrolls under it. -->
        <div class="flex shrink-0 border-b border-border/60 px-4 py-3 sm:px-5">
          <CatalogSearchField
            v-model="search"
            compact
            :label="t('musicLibrary.list.filters.search')"
            :placeholder="t('musicLibrary.list.filters.searchPlaceholder')"
          />
        </div>

        <DialogBody class="gap-3" @scroll="handleListScroll">
          <CatalogFilterPanel
            default-collapsed
            :active-count="activeFilterCount"
            :title="t('musicLibrary.list.filters.title')"
            :count-label="t('musicLibrary.list.results.count', { count: visibleEntries.length })"
            :reset-label="t('musicLibrary.list.filters.reset')"
            @reset="resetFilters"
          >
            <CatalogSelectField
              :label="t('musicLibrary.list.filters.difficulty')"
              :all-label="t('musicLibrary.list.filters.difficultyAll')"
              :options="difficultyFieldOptions"
              :model-value="filterDifficulty"
              @update:model-value="updateFilterDifficulty"
            />

            <div class="grid min-w-0 grid-cols-1 gap-2">
              <p class="text-sm font-medium">{{ t("musicLibrary.list.filters.level") }}</p>
              <div class="grid min-w-0 grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2">
                <Input
                  v-model.number="levelMin"
                  type="number"
                  min="1"
                  inputmode="numeric"
                  :placeholder="t('musicLibrary.list.filters.levelMin')"
                  :aria-label="t('musicLibrary.list.filters.levelMin')"
                />
                <span class="text-muted-foreground">-</span>
                <Input
                  v-model.number="levelMax"
                  type="number"
                  min="1"
                  inputmode="numeric"
                  :placeholder="t('musicLibrary.list.filters.levelMax')"
                  :aria-label="t('musicLibrary.list.filters.levelMax')"
                />
              </div>
            </div>

            <div class="@container grid min-w-0 grid-cols-1 gap-2">
              <p class="text-sm font-medium">{{ t("musicLibrary.list.filters.character") }}</p>
              <div class="grid min-w-0 grid-cols-1 items-center gap-2 @xs:grid-cols-[minmax(0,1fr)_8rem]">
                <Label :id="characterLabelId" :for="characterId" class="sr-only">
                  {{ t("musicLibrary.list.filters.character") }}
                </Label>
                <Select
                  :id="characterId"
                  :model-value="filterCharacterId != null ? String(filterCharacterId) : '__all__'"
                  @update:model-value="(value: AcceptableValue) =>
                    updateCharacter(typeof value === 'string' && value !== '__all__' ? value : null)"
                >
                  <SelectTrigger class="w-full" :aria-labelledby="characterLabelId">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__all__">
                      {{ t("musicLibrary.list.filters.characterAll") }}
                    </SelectItem>
                    <SelectItem
                      v-for="option in characterFieldOptions"
                      :key="option.value"
                      :value="option.value"
                    >
                      <span class="flex items-center gap-2">
                        <img
                          v-if="option.iconUrl"
                          :src="option.iconUrl"
                          alt=""
                          class="size-4 shrink-0 rounded-full"
                          loading="lazy"
                          @error="handleSekaiImageError($event, option.iconUrl)"
                        >
                        {{ option.label }}
                      </span>
                    </SelectItem>
                  </SelectContent>
                </Select>
                <Label :id="characterScopeLabelId" :for="characterScopeId" class="sr-only">
                  {{ t("musicLibrary.list.filters.character") }}
                </Label>
                <Select
                  :id="characterScopeId"
                  :model-value="characterScope"
                  :disabled="filterCharacterId == null"
                  @update:model-value="updateCharacterScope"
                >
                  <SelectTrigger class="w-full" :aria-labelledby="characterScopeLabelId">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem
                      v-for="scope in MUSIC_CHARACTER_FILTER_SCOPES"
                      :key="scope"
                      :value="scope"
                    >
                      {{ t(`musicLibrary.list.filters.characterScope.${scope}`) }}
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <CatalogChipsField
              v-model="selectedTags"
              :label="t('musicLibrary.list.filters.tag')"
              :options="tagFieldOptions"
            />

            <CatalogSelectField
              :label="t('musicLibrary.list.filters.year')"
              :all-label="t('musicLibrary.list.filters.yearAll')"
              :options="yearFieldOptions"
              :model-value="selectedYear != null ? String(selectedYear) : null"
              @update:model-value="updateYear"
            />

            <div class="@container grid min-w-0 grid-cols-1 gap-2">
              <p class="text-sm font-medium">{{ t("musicLibrary.list.filters.sort") }}</p>
              <div class="grid min-w-0 grid-cols-1 items-center gap-2 @xs:grid-cols-[minmax(0,1fr)_6rem]">
                <Label :id="sortLabelId" :for="sortId" class="sr-only">
                  {{ t("musicLibrary.list.filters.sort") }}
                </Label>
                <Select
                  :id="sortId"
                  :model-value="sortKey"
                  @update:model-value="(value: AcceptableValue) => updateSortKey(typeof value === 'string' ? value : null)"
                >
                  <SelectTrigger class="w-full" :aria-labelledby="sortLabelId">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem v-for="key in MUSIC_SORT_KEYS" :key="key" :value="key">
                      {{ t(`musicLibrary.list.sort.${key}`) }}
                    </SelectItem>
                  </SelectContent>
                </Select>
                <Label :id="sortDirectionLabelId" :for="sortDirectionId" class="sr-only">
                  {{ t("musicLibrary.list.filters.sort") }}
                </Label>
                <Select :id="sortDirectionId" :model-value="sortDirection" @update:model-value="updateSortDirection">
                  <SelectTrigger class="w-full" :aria-labelledby="sortDirectionLabelId">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="desc">{{ t("musicLibrary.list.filters.sortDirection.desc") }}</SelectItem>
                    <SelectItem value="asc">{{ t("musicLibrary.list.filters.sortDirection.asc") }}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </CatalogFilterPanel>

          <div>
            <div
              v-if="visibleEntries.length > 0"
              class="grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-6"
            >
              <button
                v-for="entry in renderedEntries"
                :key="entry.id"
                type="button"
                :class="[
                  'group flex flex-col gap-1.5 rounded-lg border bg-card p-2 text-left transition-colors [content-visibility:auto] [contain-intrinsic-size:auto_180px] hover:bg-accent/50 dark:hover:bg-accent/30',
                  selectedEntry?.id === entry.id ? 'ring-2 ring-primary' : '',
                ]"
                @click="selectEntry(entry)"
              >
                <div class="relative aspect-square w-full overflow-hidden rounded-md">
                  <MusicJacket
                    :url="jacketUrl(entry)"
                    :alt="entry.title"
                    class="size-full"
                    :class="isMusicEntryUnreleased(entry) && blurUnreleased ? 'blur-md scale-105' : ''"
                  />
                  <span
                    v-if="isMusicEntryUnreleased(entry)"
                    class="absolute right-1 top-1 rounded bg-red-600 px-1 py-0.5 text-[10px] font-semibold leading-none text-white"
                  >
                    {{ t("sekaiUnreleased.badge") }}
                  </span>
                </div>
                <p class="truncate text-xs font-medium" :title="entry.title">{{ entry.title }}</p>
                <div class="mt-auto flex flex-wrap gap-1">
                  <span
                    v-for="item in entryDifficultyBadges(entry)"
                    :key="item.difficulty"
                    :class="[resolveMusicDifficultyChipClass(item.difficulty), 'min-w-6 cursor-pointer px-1 py-0.5 hover:opacity-80']"
                    :title="difficultyLabel(item.difficulty)"
                    @click.stop="selectEntry(entry, item.difficulty)"
                  >
                    {{ item.playLevel ?? "-" }}
                  </span>
                </div>
              </button>
            </div>
            <div
              v-else
              class="p-10 text-center text-sm text-muted-foreground"
            >
              {{
                loading
                  ? t("deckRecommend.select.loading")
                  : aliasPending
                    ? t("musicLibrary.list.results.aliasSearching")
                    : t("musicLibrary.list.results.empty")
              }}
            </div>
          </div>
        </DialogBody>
      </DialogContent>
    </Dialog>
  </div>
</template>
