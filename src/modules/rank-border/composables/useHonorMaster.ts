import type { Ref } from "vue"
import { useCatalogResource, type CatalogResource } from "@/shared/sekai/use-catalog-resource"
import type { SekaiRegion } from "@/types"
import {
  buildMasterRecordMap,
  readMasterRecords,
  type RankBorderMasterBondsHonor,
  type RankBorderMasterBondsHonorWord,
  type RankBorderMasterGameCharacterUnit,
  type RankBorderMasterHonor,
  type RankBorderMasterHonorBackground,
  type RankBorderMasterHonorGroup,
  type RankBorderMasterHonorWord,
} from "../lib/master-data-types"

const HONOR_MASTER_KEY = "rank-border/honors"
/** Not every server ships the JP 7 customization tables. */
const HONOR_CUSTOMIZATION_FILES = ["honorBackgrounds", "honorWords"] as const
const HONOR_MASTER_FILES = [
  "honors",
  "honorGroups",
  "bondsHonors",
  "bondsHonorWords",
  "gameCharacterUnits",
  ...HONOR_CUSTOMIZATION_FILES,
] as const

export type HonorMaster = {
  honorById: Map<number, RankBorderMasterHonor>
  honorGroupById: Map<number, RankBorderMasterHonorGroup>
  honorBackgroundById: Map<number, RankBorderMasterHonorBackground>
  honorWordById: Map<number, RankBorderMasterHonorWord>
  bondsHonorById: Map<number, RankBorderMasterBondsHonor>
  bondsHonorWordById: Map<number, RankBorderMasterBondsHonorWord>
  gameCharacterUnitById: Map<number, RankBorderMasterGameCharacterUnit>
}

export function buildHonorMaster(files: Record<string, unknown>): HonorMaster {
  return {
    honorById: buildMasterRecordMap(readMasterRecords<RankBorderMasterHonor>(files.honors)),
    honorGroupById: buildMasterRecordMap(readMasterRecords<RankBorderMasterHonorGroup>(files.honorGroups)),
    honorBackgroundById: buildMasterRecordMap(readMasterRecords<RankBorderMasterHonorBackground>(files.honorBackgrounds)),
    honorWordById: buildMasterRecordMap(readMasterRecords<RankBorderMasterHonorWord>(files.honorWords)),
    bondsHonorById: buildMasterRecordMap(readMasterRecords<RankBorderMasterBondsHonor>(files.bondsHonors)),
    bondsHonorWordById: buildMasterRecordMap(readMasterRecords<RankBorderMasterBondsHonorWord>(files.bondsHonorWords)),
    gameCharacterUnitById: buildMasterRecordMap(readMasterRecords<RankBorderMasterGameCharacterUnit>(files.gameCharacterUnits)),
  }
}

/** The tables an honor badge is drawn from; loads nothing while the region is null. */
export function useHonorMaster(region: Ref<SekaiRegion | null>): CatalogResource<HonorMaster> {
  return useCatalogResource(region, HONOR_MASTER_KEY, HONOR_MASTER_FILES, buildHonorMaster, {
    optional: HONOR_CUSTOMIZATION_FILES,
  })
}
