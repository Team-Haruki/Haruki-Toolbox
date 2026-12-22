import { computed, type ComputedRef, type Ref } from "vue"
import type { SekaiRegion } from "@/types"
import type { CatalogCharacter, SekaiUnit } from "@/shared/sekai/catalog"
import { combineSectionState, type CatalogSectionState } from "@/shared/sekai/catalog-section-state"
import { useSekaiDataStore } from "@/shared/stores/sekai-data"
import type { EventBoxInfo } from "@/modules/music-library/lib/event-box"
import type { MusicLibraryEntry, MusicVocalCharacterSummary, MusicVocalEntry } from "@/shared/sekai/indexes/music-data"
import {
  listMusicCategoryOptions,
  listMusicTagOptions,
  listMusicYearOptions,
  listMusicLevelOptions,
} from "@/modules/music-library/lib/music-filter"
import { MUSIC_CATEGORY_ORDER, MUSIC_TAG_ORDER } from "@/modules/music-library/lib/music-labels"
import type { MusicDataFilter } from "@/modules/music-library/lib/music-query"
import { useMusicEventContext } from "./useMusicEventContext"
import { useMusicsIndex } from "@/shared/sekai/indexes/use-musics-index"
import { useMusicVocalsResource } from "./useMusicVocalsResource"

const EMPTY_ENTRIES: MusicLibraryEntry[] = []

export type MusicCatalogList = {
  /** Every song with the synthetic box / World Link tags applied. */
  entries: ComputedRef<MusicLibraryEntry[]>
  characters: ComputedRef<CatalogCharacter[]>
  characterMap: ComputedRef<Map<number, CatalogCharacter>>
  unitColorMap: ComputedRef<Map<SekaiUnit, string> | null>
  musicEventBoxes: ComputedRef<Map<number, EventBoxInfo>>
  musicVocalCharacters: ComputedRef<Map<number, MusicVocalCharacterSummary>>
  /** Every vocal version by song (null until the vocals index is loaded): what the list's play buttons start. */
  vocalsByMusic: ComputedRef<Map<number, MusicVocalEntry[]> | null>
  tagOptions: ComputedRef<string[]>
  categoryOptions: ComputedRef<string[]>
  yearOptions: ComputedRef<number[]>
  levelOptions: ComputedRef<number[]>
  /** jp ships no `categories`; the MV filter hides itself when false. */
  hasCategories: ComputedRef<boolean>
  /** The characters index has data (its ids can be resolved, or found missing). */
  charactersReady: ComputedRef<boolean>
  /** First load of the song index (no entries yet). */
  loading: ComputedRef<boolean>
  /** Any of the backing resources is (re)loading. */
  refreshing: ComputedRef<boolean>
  error: Ref<string | null>
  /** Data is on screen but the last remote refresh failed (offline notice). */
  warning: ComputedRef<string | null>
  ready: ComputedRef<boolean>
  /** The data behind the singer filter and the tags that come from events. */
  filterData: CatalogSectionState
  /** Filters whose data did not load. */
  failedFilters: ComputedRef<ReadonlySet<MusicDataFilter>>
  /** Kept for `useMusicLibraryList` (deck-recommend song picker). */
  regionState: ComputedRef<ReturnType<typeof useSekaiDataStore>["regionStates"][SekaiRegion]>
  reload: () => Promise<void>
}

/**
 * The `/music` list built on the canonical indexes. Songs render as soon as
 * the musics index is ready; box hints, World Link tags and singer filters
 * fill in when the events / cards / vocals resources arrive.
 */
export function useMusicCatalogList(region: Ref<SekaiRegion>): MusicCatalogList {
  const sekaiDataStore = useSekaiDataStore()
  const musics = useMusicsIndex(region)
  const vocals = useMusicVocalsResource(region)
  const context = useMusicEventContext(region)
  const { characters } = context

  const entries = computed(() => context.tagEntries(musics.data.value?.entries ?? EMPTY_ENTRIES))

  const vocalsData = combineSectionState([vocals])
  const eventData = combineSectionState([context.events, context.cards, characters, context.eventMusics])

  const resources = [musics, vocals, context.events, context.cards, characters, context.eventMusics]

  return {
    entries,
    characters: computed(() => characters.data.value?.characters ?? []),
    characterMap: computed(() => characters.data.value?.characterMap ?? new Map<number, CatalogCharacter>()),
    unitColorMap: computed(() => characters.data.value?.unitColorMap ?? null),
    musicEventBoxes: context.musicEventBoxes,
    musicVocalCharacters: computed(
      () => vocals.data.value?.characterSummaries ?? new Map<number, MusicVocalCharacterSummary>(),
    ),
    vocalsByMusic: computed(() => vocals.data.value?.byMusic ?? null),
    tagOptions: computed(() => listMusicTagOptions(entries.value, MUSIC_TAG_ORDER)),
    categoryOptions: computed(() => listMusicCategoryOptions(entries.value, MUSIC_CATEGORY_ORDER)),
    yearOptions: computed(() => listMusicYearOptions(entries.value)),
    levelOptions: computed(() => listMusicLevelOptions(entries.value)),
    hasCategories: computed(() => musics.data.value?.hasCategories ?? false),
    charactersReady: computed(() => characters.data.value != null),
    loading: computed(() => musics.loading.value),
    refreshing: computed(() => resources.some((resource) => resource.refreshing.value)),
    error: musics.error,
    warning: musics.warning,
    ready: musics.ready,
    filterData: combineSectionState([vocals, context.events, context.cards, characters, context.eventMusics]),
    failedFilters: computed(() => new Set([
      ...(vocalsData.error.value != null ? ["singers"] as const : []),
      ...(eventData.error.value != null ? ["eventTags"] as const : []),
    ])),
    regionState: computed(() => sekaiDataStore.regionStates[region.value]),
    reload: async () => {
      await Promise.all(resources.map((resource) => resource.reload()))
    },
  }
}
