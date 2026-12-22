import { computed, type Ref } from "vue"
import type { SekaiRegion } from "@/types"
import type { SekaiAssetEndpointPreference } from "@/shared/sekai/types"
import { useHonorMaster } from "@/modules/rank-border/composables/useHonorMaster"
import { resolveProfileHonorViews, type HonorVisualContext } from "@/modules/rank-border/lib/honor-visuals"
import { normalizeProfileHonors } from "@/modules/rank-border/lib/rank-border"
import type { RankBorderHonorView } from "@/modules/rank-border/lib/rank-border-types"

/**
 * Draws the player's three profile honors with the shared badge renderer.
 * The honor master tables are loaded lazily for the account's region. Honors
 * are decoration on the profile header: while the tables are missing, or
 * after a failed load, the list is empty rather than a row of broken badges.
 */
export function useProfileHonors(
  region: Ref<SekaiRegion | null>,
  rawHonors: Ref<unknown>,
  assetEndpoint: Ref<SekaiAssetEndpointPreference>,
) {
  const master = useHonorMaster(region)

  const honorViews = computed<RankBorderHonorView[]>(() => {
    const targetRegion = region.value
    const index = master.data.value
    if (targetRegion == null || index == null || index.honorById.size === 0) {
      return []
    }

    const honors = normalizeProfileHonors(rawHonors.value)
    if (honors.length === 0) {
      return []
    }

    const ctx: HonorVisualContext = {
      cardById: new Map(),
      ...index,
      region: targetRegion,
      assetEndpoint: assetEndpoint.value,
      localMockAssets: false,
    }
    return resolveProfileHonorViews(honors, ctx, 3, "player-profile")
  })

  return { honorViews }
}
