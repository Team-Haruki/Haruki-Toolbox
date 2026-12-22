import { computed, type ComputedRef, type Ref } from "vue"
import type { SekaiRegion } from "@/types"
import { combineSectionState, type CatalogSectionState } from "@/shared/sekai/catalog-section-state"
import type { SekaiEventItem } from "@/shared/sekai/indexes/event-filter"
import { useEventsIndex } from "@/shared/sekai/indexes/use-events-index"

const EMPTY_ATTR_MAP: ReadonlyMap<number, Set<string>> = new Map()

export type UseEventCatalogResult = {
  /** Every event of the region, newest first. */
  events: ComputedRef<SekaiEventItem[]>
  /** eventId → bonus card attributes. */
  bonusAttrMap: ComputedRef<ReadonlyMap<number, Set<string>>>
  /** Loading, a failed download and its retry. */
  state: CatalogSectionState
}

/**
 * Lightweight event catalog for pickers outside the events module (deck
 * recommend). A thin view over the shared events index, so the picker and
 * the catalog pages share one build of `events.json`.
 */
export function useEventCatalog(region: Ref<SekaiRegion>): UseEventCatalogResult {
  const index = useEventsIndex(region)

  return {
    events: computed(() => index.data.value?.list ?? []),
    bonusAttrMap: computed(() => index.data.value?.bonusAttrMap ?? EMPTY_ATTR_MAP),
    state: combineSectionState([index]),
  }
}
