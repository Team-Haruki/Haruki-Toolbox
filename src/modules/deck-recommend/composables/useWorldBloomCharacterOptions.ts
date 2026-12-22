import { computed, type Ref } from "vue"
import type { SekaiRegion } from "@/types"
import { normalizeCatalogRecords } from "@/shared/sekai/catalog"
import { combineSectionState } from "@/shared/sekai/catalog-section-state"
import { useEventsIndex } from "@/shared/sekai/indexes/use-events-index"
import { useCatalogResource } from "@/shared/sekai/use-catalog-resource"
import {
  resolveWorldBloomDefaultGameCharacterId,
  resolveWorldBloomGameCharacterIds,
  type SekaiWorldBloom,
} from "../lib/master-options"

const WORLD_BLOOMS_KEY = "deck-recommend/world-blooms"
const WORLD_BLOOMS_FILES = ["worldBlooms"] as const

function pickWorldBlooms(files: Record<string, unknown>): SekaiWorldBloom[] {
  return normalizeCatalogRecords(files.worldBlooms)
}

export function useWorldBloomCharacterOptions(
  region: Ref<SekaiRegion>,
  selectedEventId: Ref<string | null>,
) {
  const events = useEventsIndex(region)
  const worldBlooms = useCatalogResource(region, WORLD_BLOOMS_KEY, WORLD_BLOOMS_FILES, pickWorldBlooms)

  const eventList = computed(() => events.data.value?.list ?? [])
  const chapters = computed(() => worldBlooms.data.value ?? [])
  const characterIds = computed(() =>
    resolveWorldBloomGameCharacterIds(selectedEventId.value, eventList.value, chapters.value))

  return {
    characterIds,
    defaultCharacterId: computed(() =>
      resolveWorldBloomDefaultGameCharacterId(selectedEventId.value, eventList.value, chapters.value)),
    /**
     * Whether the event's chapters were read, or it is known to have none. An
     * empty `characterIds` says nothing before that: it is also what a failed
     * download leaves.
     */
    known: computed(() => {
      if (selectedEventId.value == null) {
        return true
      }
      const event = events.data.value?.byId.get(Number(selectedEventId.value))
      return events.data.value != null && (event?.eventType !== "world_bloom" || worldBlooms.data.value != null)
    }),
    /** Loading, a failed download and its retry. */
    state: combineSectionState([events, worldBlooms], () => selectedEventId.value != null),
  }
}
