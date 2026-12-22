import { computed, type Ref } from "vue"
import type { SekaiRegion } from "@/types"
import { buildCatalogCharacterMap, type CatalogCharacter } from "@/shared/sekai/catalog"
import { useCatalogResource } from "@/shared/sekai/use-catalog-resource"
import { useSekaiDataStore } from "@/shared/stores/sekai-data"
import { normalizeEventItems, type SekaiEventItem } from "@/shared/sekai/indexes/event-filter"
import {
  buildEventsById,
  buildHonorRankIndex,
  buildHonorRankIndexFromNames,
  buildWorldBloomChapterNoIndex,
  type EventRankTier,
} from "../lib/event-records"

const EVENT_RECORDS_KEY = "events/records"
const RECORD_FILES = [
  "events",
  "gameCharacters",
  "worldBlooms",
  "worldBloomChapterRankingRewardRanges",
  "resourceBoxes",
  "resourceBoxDetails",
  "honors",
  "honorGroups",
] as const

/** Files some region dumps don't ship (e.g. cn has no resourceBoxes.json). */
const RECORD_OPTIONAL_FILES = [
  "resourceBoxDetails",
  "resourceBoxes",
  "worldBloomChapterRankingRewardRanges",
] as const

type EventRecordsIndex = {
  eventsById: Map<number, SekaiEventItem>
  characterMap: Map<number, CatalogCharacter>
  chapterNoIndex: Map<string, number>
  honorRankIndex: Map<number, { key: string; tier: EventRankTier }>
}

function buildEventRecordsIndex(files: Record<string, unknown>): EventRecordsIndex {
  return {
    eventsById: buildEventsById(normalizeEventItems(files.events)),
    characterMap: buildCatalogCharacterMap(files.gameCharacters),
    chapterNoIndex: buildWorldBloomChapterNoIndex(files.worldBlooms),
    // Resource-box chain entries win; name-matched entries fill the gaps for
    // dumps without resourceBoxes.json (currently cn).
    honorRankIndex: new Map([
      ...buildHonorRankIndexFromNames(files.honors, files.honorGroups, files.events),
      ...buildHonorRankIndex(
        files.events,
        files.worldBloomChapterRankingRewardRanges,
        files.resourceBoxes,
        files.resourceBoxDetails,
      ),
    ]),
  }
}

/**
 * Masterdata needed by the event records page, driven by the selected game
 * account's server (not the catalog region).
 */
export function useEventRecordsMaster(region: Ref<SekaiRegion | null>) {
  const sekaiDataStore = useSekaiDataStore()
  const { data, loading, error, reload } = useCatalogResource(
    region,
    EVENT_RECORDS_KEY,
    RECORD_FILES,
    buildEventRecordsIndex,
    { optional: RECORD_OPTIONAL_FILES, keepRaw: false },
  )

  return {
    eventsById: computed<EventRecordsIndex["eventsById"]>(() => data.value?.eventsById ?? new Map()),
    characterMap: computed<EventRecordsIndex["characterMap"]>(() => data.value?.characterMap ?? new Map()),
    chapterNoIndex: computed<EventRecordsIndex["chapterNoIndex"]>(() => data.value?.chapterNoIndex ?? new Map()),
    honorRankIndex: computed<EventRecordsIndex["honorRankIndex"]>(() => data.value?.honorRankIndex ?? new Map()),
    regionState: computed(() => region.value ? sekaiDataStore.regionStates[region.value] : null),
    loading,
    error,
    reload,
  }
}
