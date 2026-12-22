<script setup lang="ts">
import { computed, ref, toRef } from "vue"
import { useI18n } from "vue-i18n"
import { LayoutGrid, List, ListMusic, Play } from "lucide-vue-next"
import { Button } from "@/components/ui/button"
import { useCatalogScrollMemory } from "@/composables/useCatalogScrollMemory"
import { useCatalogViewPreference } from "@/composables/useCatalogViewPreference"
import { useNowTick } from "@/composables/useNowTick"
import { usePagedSlice } from "@/composables/usePagedSlice"
import { useRouteQueryState } from "@/composables/useRouteQueryState"
import CatalogDownloadProgress from "@/shared/components/catalog/CatalogDownloadProgress.vue"
import CatalogEmptyState from "@/shared/components/catalog/CatalogEmptyState.vue"
import CatalogErrorState from "@/shared/components/catalog/CatalogErrorState.vue"
import CatalogFilterPanel from "@/shared/components/catalog/CatalogFilterPanel.vue"
import CatalogPageShell from "@/shared/components/catalog/CatalogPageShell.vue"
import CatalogPagination from "@/shared/components/catalog/CatalogPagination.vue"
import CatalogRegionSelect from "@/shared/components/catalog/CatalogRegionSelect.vue"
import CatalogResultsBar from "@/shared/components/catalog/CatalogResultsBar.vue"
import CatalogSearchField from "@/shared/components/catalog/CatalogSearchField.vue"
import type { CatalogFieldOption, CatalogSortOption, CatalogViewOption } from "@/shared/components/catalog/types"
import { applyCatalogRegionQuery, useEffectiveCatalogRegion } from "@/shared/sekai/catalog-region"
import {
  resolveSekaiDifficultyLabel,
  resolveSekaiMusicCategoryLabel,
  resolveSekaiMusicTagLabel,
} from "@/shared/sekai/labels"
import { useAliasMatches } from "@/shared/sekai/use-alias-matches"
import { useUnreleasedContentDisplay } from "@/shared/sekai/unreleased"
import { useSettingsStore } from "@/shared/stores/settings"
import MusicFilterFields from "@/modules/music-library/components/MusicFilterFields.vue"
import MusicResults from "@/modules/music-library/components/MusicResults.vue"
import { useMusicCatalogList } from "@/modules/music-library/composables/useMusicCatalogList"
import { useMusicDateFormatter } from "@/modules/music-library/composables/useMusicDateFormatter"
import { provideMusicListPlayer } from "@/modules/music-library/composables/useMusicListPlayer"
import { resolveMusicJacketUrl } from "@/shared/sekai/indexes/music-assets"
import { MUSIC_DIFFICULTIES, MUSIC_DIFFICULTY_COLORS } from "@/shared/sekai/indexes/music-difficulties"
import {
  excludeUnreleasedMusicEntries,
  filterMusicEntries,
  isMusicEntryUnreleased,
  sortMusicEntries,
} from "@/modules/music-library/lib/music-filter"
import {
  MUSIC_QUERY_SORTS,
  buildMusicActiveChips,
  musicQueryCodec,
  removeMusicChip,
  resolveMusicSortKey,
  toMusicLibraryFilter,
  type MusicQuerySort,
} from "@/modules/music-library/lib/music-query"
import {
  formatMusicDate,
  listMusicDifficultyPills,
  resolveMusicEventBoxView,
  type MusicListRow,
} from "@/modules/music-library/lib/music-view"

const MUSIC_VIEWS = ["grid", "list"] as const
type MusicView = (typeof MUSIC_VIEWS)[number]

const { t, te } = useI18n()
const labels = { t, te }
const settingsStore = useSettingsStore()
// A shared link names its server (`?region=`): apply it before the region is read.
applyCatalogRegionQuery()
const { region } = useEffectiveCatalogRegion()
const { hideUnreleased, blurUnreleased } = useUnreleasedContentDisplay()
const {
  entries,
  characters,
  characterMap,
  musicEventBoxes,
  musicVocalCharacters,
  vocalsByMusic,
  tagOptions: tagValues,
  categoryOptions: categoryValues,
  yearOptions: yearValues,
  levelOptions,
  hasCategories,
  filterData,
  failedFilters,
  charactersReady,
  loading,
  refreshing,
  error,
  warning,
  ready: listReady,
  reload,
} = useMusicCatalogList(region)

// The jackets' play buttons start songs in the site-wide player.
const listPlayer = provideMusicListPlayer({
  region,
  preference: computed(() => settingsStore.currentAssetEndpoint),
  vocalsByMusic,
  characterMap,
})

// The URL is the state; layout preferences stay on the device.
const { state, patch, reset, activeFilterCount } = useRouteQueryState(musicQueryCodec, {
  debounceKeys: ["q"],
  pageKey: "page",
  pageNeutralKeys: ["size"],
})
const view = useCatalogViewPreference<MusicView>("music", "view", () => "grid", MUSIC_VIEWS)
const now = useNowTick(30_000)
const dateFormatter = useMusicDateFormatter()
const { matchedIds: aliasMatchedIds, pending: aliasPending, unavailable: aliasUnavailable } = useAliasMatches("music", toRef(state, "q"))

// The placeholder promises alias search only while the alias API answers.
const searchPlaceholder = computed(() => (
  aliasUnavailable.value
    ? t("musicLibrary.list.filters.searchPlaceholderNoAlias")
    : t("musicLibrary.list.filters.searchPlaceholder")
))

const difficultyOptions = computed<CatalogFieldOption[]>(() => MUSIC_DIFFICULTIES.map((difficulty) => ({
  value: difficulty,
  label: resolveSekaiDifficultyLabel(labels, difficulty),
  color: MUSIC_DIFFICULTY_COLORS[difficulty],
})))
const tagOptions = computed<CatalogFieldOption[]>(() => tagValues.value.map((tag) => ({
  value: tag,
  label: resolveSekaiMusicTagLabel(labels, tag),
})))
const categoryOptions = computed<CatalogFieldOption[]>(() => categoryValues.value.map((category) => ({
  value: category,
  label: resolveSekaiMusicCategoryLabel(labels, category),
})))
const yearOptions = computed<CatalogFieldOption[]>(() => yearValues.value.map((year) => ({
  value: String(year),
  label: String(year),
})))
const sortOptions = computed<CatalogSortOption[]>(() => MUSIC_QUERY_SORTS.map((sort) => ({
  value: sort,
  label: t(`musicLibrary.list.sort.${resolveMusicSortKey(sort)}`),
})))
const viewOptions = computed<CatalogViewOption[]>(() => [
  { value: "grid", label: t("catalog.view.grid"), icon: LayoutGrid },
  { value: "list", label: t("catalog.view.list"), icon: List },
])

const filter = computed(() => toMusicLibraryFilter(state, { hasCategories: hasCategories.value, failed: failedFilters.value }))

const visibleEntries = computed(() => {
  const filtered = filterMusicEntries(entries.value, filter.value, {
    eventBoxes: musicEventBoxes.value,
    vocalCharacters: musicVocalCharacters.value,
    aliasMatchedIds: aliasMatchedIds.value,
  })
  const released = hideUnreleased.value ? excludeUnreleasedMusicEntries(filtered, now.value) : filtered
  return sortMusicEntries(released, resolveMusicSortKey(state.sort), state.dir, state.diff)
})

// "Play all" queues the whole result, every page of it, in the order shown.
const canPlayAll = computed(() => visibleEntries.value.some((entry) => listPlayer.canPlay(entry)))

const { pageItems, totalPages } = usePagedSlice(visibleEntries, toRef(state, "page"), toRef(state, "size"))

const rows = computed<MusicListRow[]>(() => pageItems.value.map((entry) => ({
  entry,
  jacketUrl: resolveMusicJacketUrl(region.value, entry.assetbundleName, settingsStore.currentAssetEndpoint),
  dateLabel: formatMusicDate(entry.publishedAt, dateFormatter.value),
  unreleased: isMusicEntryUnreleased(entry, now.value),
  eventBox: resolveMusicEventBoxView(musicEventBoxes.value.get(entry.id), characterMap.value),
  pills: listMusicDifficultyPills(entry),
})))

const activeChips = computed(() => buildMusicActiveChips(state, {
  difficultyLabel: (difficulty) => resolveSekaiDifficultyLabel(labels, difficulty),
  tagLabel: (tag) => resolveSekaiMusicTagLabel(labels, tag),
  categoryLabel: (category) => resolveSekaiMusicCategoryLabel(labels, category),
  characterName: (characterId) => characterMap.value.get(characterId)?.name ?? null,
  charactersReady: charactersReady.value,
  scopeLabel: (scope) => t(`musicLibrary.list.filters.characterScope.${scope}`),
  hasCategories: hasCategories.value,
}, (key, params) => t(key, params ?? {})))

const countLabel = computed(() => t("musicLibrary.list.results.count", { count: visibleEntries.value.length }))
const showError = computed(() => error.value != null && entries.value.length === 0)
// A filter by singer or event finds nothing until its data is there; that is not an empty answer.
const answerPending = computed(() => visibleEntries.value.length === 0 && activeFilterCount.value > 0 && filterData.loading.value)
const showSkeleton = computed(() => !showError.value && (answerPending.value || (loading.value && entries.value.length === 0)))
const emptyMessage = computed(() => (
  aliasPending.value ? t("musicLibrary.list.results.aliasSearching") : t("musicLibrary.list.results.empty")
))

const resultsEl = ref<HTMLElement | null>(null)
const ready = computed(() => !showSkeleton.value && !showError.value && (rows.value.length > 0 || listReady.value))
useCatalogScrollMemory(ready)

function handleSortUpdate(value: string) {
  if ((MUSIC_QUERY_SORTS as readonly string[]).includes(value)) {
    state.sort = value as MusicQuerySort
  }
}

function handleViewUpdate(value: string) {
  if ((MUSIC_VIEWS as readonly string[]).includes(value)) {
    view.value = value as MusicView
  }
}
</script>

<template>
  <CatalogPageShell :title="t('musicLibrary.list.title')" :description="t('musicLibrary.list.description')" class="py-4">
    <template #actions>
      <Button as-child variant="outline" size="sm">
        <RouterLink :to="{ name: 'musicLibrary.playlists' }" data-testid="music-playlists-link">
          <ListMusic aria-hidden="true" />
          {{ t("musicPlaylists.title") }}
        </RouterLink>
      </Button>
    </template>

    <template #toolbar>
      <div class="flex min-w-0 flex-1 flex-col gap-1">
        <CatalogSearchField
          v-model="state.q"
          compact
          :label="t('musicLibrary.list.filters.search')"
          :placeholder="searchPlaceholder"
        />
        <p v-if="aliasUnavailable" class="text-xs text-muted-foreground" role="status">
          {{ t("searchAlias.unavailable") }}
        </p>
      </div>
      <CatalogRegionSelect />
    </template>

    <template #filters>
      <CatalogFilterPanel
        :title="t('musicLibrary.list.filters.title')"
        :count-label="ready ? countLabel : null"
        :reset-label="t('musicLibrary.list.filters.reset')"
        page-key="music"
        content-class="flex flex-col gap-4"
        :active-count="activeFilterCount"
        :active-chips="activeChips"
        @reset="reset()"
        @remove-chip="removeMusicChip(state, $event)"
      >
        <MusicFilterFields
          :state="state"
          @patch="patch"
          :difficulty-options="difficultyOptions"
          :tag-options="tagOptions"
          :category-options="categoryOptions"
          :year-options="yearOptions"
          :characters="characters"
          :level-options="levelOptions"
          :has-categories="hasCategories"
          :data-state="filterData"
          :failed-filters="failedFilters"
        />
      </CatalogFilterPanel>
    </template>

    <CatalogErrorState
      v-if="showError"
      :message="t('catalog.results.loadError')"
      :detail="error"
      :retrying="refreshing"
      @retry="reload"
    />
    <template v-else>
      <CatalogResultsBar
        v-model:direction="state.dir"
        :sort="state.sort"
        :view="view"
        :count-label="ready ? countLabel : null"
        :sort-options="sortOptions"
        :view-options="viewOptions"
        :offline="warning != null"
        sticky
        @update:sort="handleSortUpdate"
        @update:view="handleViewUpdate"
      >
        <template #extra>
          <Button
            v-if="canPlayAll"
            variant="outline"
            size="sm"
            data-testid="music-play-all"
            @click="listPlayer.playAll(visibleEntries)"
          >
            <Play aria-hidden="true" />
            {{ t("musicPlayer.playAll") }}
          </Button>
        </template>
      </CatalogResultsBar>

      <div ref="resultsEl">
        <CatalogDownloadProgress v-if="showSkeleton" :region="region">
          <MusicResults :rows="[]" :view="view" skeleton :blur="blurUnreleased" />
        </CatalogDownloadProgress>
        <MusicResults
          v-else-if="rows.length > 0"
          :rows="rows"
          :view="view"
          :skeleton="false"
          :blur="blurUnreleased"
        />
        <CatalogEmptyState v-else :message="emptyMessage">
          <template v-if="activeFilterCount > 0 && !aliasPending" #action>
            <Button variant="outline" size="sm" @click="reset()">{{ t("catalog.filters.clearAll") }}</Button>
          </template>
        </CatalogEmptyState>
      </div>
    </template>

    <template #footer>
      <CatalogPagination
        v-if="!showError && rows.length > 0"
        v-model:page="state.page"
        v-model:page-size="state.size"
        :total="visibleEntries.length"
        :total-pages="totalPages"
        :anchor="resultsEl"
        hide-when-single-page
      />
    </template>
  </CatalogPageShell>
</template>
