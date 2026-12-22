import { computed, type Ref } from "vue"
import { useCardsIndex } from "@/shared/sekai/indexes/use-cards-index"
import { useSettingsStore } from "@/shared/stores/settings"
import type { SekaiRegion } from "@/types"
import { isLocalMockTrackerEndpoint } from "../api/tracker-url"
import type { HonorVisualContext } from "../lib/honor-visuals"
import { DEFAULT_TRACKER_ENDPOINT } from "../lib/rank-border-constants"
import { buildHonorMaster, useHonorMaster } from "./useHonorMaster"

const NO_HONORS = buildHonorMaster({})
const NO_CARDS: HonorVisualContext["cardById"] = new Map()

/**
 * What the leader card and honor resolvers in `../lib/honor-visuals` read:
 * the card and honor tables of the region. The tables are large and the
 * ranking is readable without them, so they load once `wanted` says that
 * there is a player to draw.
 */
export function useRankBorderHonors(region: Ref<SekaiRegion>, wanted: Ref<boolean>) {
  const settingsStore = useSettingsStore()
  const assetRegion = computed(() => wanted.value ? region.value : null)
  const cards = useCardsIndex(assetRegion)
  const honors = useHonorMaster(assetRegion)

  const honorContext = computed<HonorVisualContext>(() => ({
    cardById: cards.data.value?.byId ?? NO_CARDS,
    ...(honors.data.value ?? NO_HONORS),
    region: region.value,
    assetEndpoint: settingsStore.currentAssetEndpoint,
    localMockAssets: isLocalMockTrackerEndpoint(DEFAULT_TRACKER_ENDPOINT),
  }))

  return { honorContext }
}
