import { computed, type Ref } from "vue"
import type { SekaiRegion } from "@/types"
import type { SekaiAssetEndpointPreference } from "@/shared/sekai/types"
import { useCatalogResource } from "@/shared/sekai/use-catalog-resource"
import { resolveProfileHonorViews, type HonorVisualContext } from "@/modules/rank-border/lib/honor-visuals"
import {
  buildMasterRecordMap,
  type RankBorderMasterBondsHonor,
  type RankBorderMasterBondsHonorWord,
  type RankBorderMasterGameCharacterUnit,
  type RankBorderMasterHonor,
  type RankBorderMasterHonorGroup,
  type RankBorderMasterHonorBackground,
  type RankBorderMasterHonorWord,
} from "@/modules/rank-border/lib/master-data-types"
import { normalizeProfileHonors } from "@/modules/rank-border/lib/rank-border"
import type { RankBorderHonorView } from "@/modules/rank-border/lib/rank-border-types"

const PROFILE_CUSTOMIZATION_FILES = ["honorBackgrounds", "honorWords"] as const

const PROFILE_HONORS_KEY = "player-profile/honors"
const PROFILE_HONORS_FILES = [
  "honors",
  "honorGroups",
  "bondsHonors",
  "bondsHonorWords",
  "gameCharacterUnits",
  ...PROFILE_CUSTOMIZATION_FILES,
] as const

function buildProfileHonorsIndex(files: Record<string, unknown>) {
  return {
    honorById: buildMasterRecordMap(asRecords<RankBorderMasterHonor>(files.honors)),
    honorGroupById: buildMasterRecordMap(asRecords<RankBorderMasterHonorGroup>(files.honorGroups)),
    honorBackgroundById: buildMasterRecordMap(asRecords<RankBorderMasterHonorBackground>(files.honorBackgrounds)),
    honorWordById: buildMasterRecordMap(asRecords<RankBorderMasterHonorWord>(files.honorWords)),
    bondsHonorById: buildMasterRecordMap(asRecords<RankBorderMasterBondsHonor>(files.bondsHonors)),
    bondsHonorWordById: buildMasterRecordMap(asRecords<RankBorderMasterBondsHonorWord>(files.bondsHonorWords)),
    gameCharacterUnitById: buildMasterRecordMap(asRecords<RankBorderMasterGameCharacterUnit>(files.gameCharacterUnits)),
  }
}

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
  const master = useCatalogResource(region, PROFILE_HONORS_KEY, PROFILE_HONORS_FILES, buildProfileHonorsIndex, {
    optional: PROFILE_CUSTOMIZATION_FILES,
  })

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

function asRecords<T>(value: unknown): T[] {
  return Array.isArray(value) ? (value as T[]) : []
}
