import type { SekaiRegion } from "@/types"

export const SEKAI_DATA_DEFAULT_MASTER_FILES = [
  "events",
  "gameCharacters",
  "musics",
  "musicDifficulties",
  "worldBlooms",
] as const

export const SEKAI_DATA_RECOMMEND_MASTER_FILES = [
  "areaItemLevels",
  "areaItems",
  "areas",
  "cardEpisodes",
  "cards",
  "cardRarities",
  "characterRanks",
  "eventCards",
  "eventDeckBonuses",
  "eventExchangeSummaries",
  "eventHonorBonuses",
  "events",
  "eventItems",
  "eventRarityBonusRates",
  "gameCharacters",
  "gameCharacterUnits",
  "honors",
  "masterLessons",
  "musicDifficulties",
  "musics",
  "musicVocals",
  "shopItems",
  "skills",
  "worldBloomDifferentAttributeBonuses",
  "worldBlooms",
  "worldBloomSupportDeckBonuses",
  "worldBloomSupportDeckUnitEventLimitedBonuses",
  "cardMysekaiCanvasBonuses",
  "mysekaiFixtureGameCharacterGroups",
  "mysekaiFixtureGameCharacterGroupPerformanceBonuses",
  "mysekaiGates",
  "mysekaiGateLevels",
] as const

export const SEKAI_DATA_RECOMMEND_OPTIONAL_MASTER_FILES = [
  "eventCardBonusLimits",
  "eventSkillScoreUpLimits",
  "eventTotalPowerLimits",
] as const

export const SEKAI_DATA_RECOMMEND_FETCH_MASTER_FILES = [
  ...SEKAI_DATA_RECOMMEND_MASTER_FILES,
  ...SEKAI_DATA_RECOMMEND_OPTIONAL_MASTER_FILES,
] as const

export const SEKAI_DATA_TOOLBOX_MASTER_FILES = SEKAI_DATA_RECOMMEND_FETCH_MASTER_FILES

export const SEKAI_DATA_OPTIONAL_MASTER_FILES = [
  ...SEKAI_DATA_RECOMMEND_OPTIONAL_MASTER_FILES,
  // Only the tw/kr/cn dumps ship a flat resourceBoxDetails.json; jp/en embed
  // the details inside resourceBoxes.json instead.
  "resourceBoxDetails",
  // The cn dump currently ships no resourceBoxes.json at all; consumers must
  // degrade gracefully when either file is missing.
  "resourceBoxes",
  "worldBloomChapterRankingRewardRanges",
  // Catalog detail extras that only some regional dumps ship (tw/kr lack
  // several Colorful-Palette-only tables); pages render without them.
  "gachaCeilExchangeSummaries",
  "gachaPickupCostumes",
  "releaseConditions",
  "musicOriginals",
  "musicArtists",
  "musicTags",
  "outsideCharacters",
  "eventStories",
  "cheerfulCarnivalSummaries",
] as const

export type SekaiDataUpdatePhase =
  | "queued"
  | "checking"
  | "fetching-master"
  | "fetching-music-metas"
  | "writing-cache"
  | "ready"
  | "clearing"

/**
 * Where an ensure failed. `version` means the region's manifest could not be
 * fetched at all (CDN unreachable / offline): every other request for the
 * region would fail the same way, so the store fails queued ones at once.
 */
export type SekaiDataWorkerErrorStage = "version" | "master" | "music-metas" | "cache"

export type SekaiDataWorkerRequest =
  | {
    /** Asks which version is current, ahead of the first `ensure-region`; nothing answers it. */
    type: "prepare-region"
    requestId: string
    region: SekaiRegion
  }
  | {
    type: "ensure-region"
    requestId: string
    region: SekaiRegion
    force?: boolean
    files?: string[]
    /**
     * Files (a subset of `files`) that may not exist for this region: a 404
     * stores `[]` instead of failing the request, in addition to the global
     * SEKAI_DATA_OPTIONAL_MASTER_FILES.
     */
    optionalFiles?: string[]
    /** Set false to skip the music-metas freshness check (pages that never read musicMetas). */
    musicMetas?: boolean
  }
  | {
    type: "clear-region"
    requestId: string
    region: SekaiRegion
  }

export type SekaiDataWorkerEvent =
  | {
    type: "progress"
    requestId: string
    region: SekaiRegion
    phase: SekaiDataUpdatePhase
    progress: number
    fileName?: string
    current?: number
    total?: number
  }
  | {
    type: "done"
    requestId: string
    region: SekaiRegion
    cacheHit: boolean
    dataVersion: string | null
    cdnVersion: string | null
    displayVersion: string | null
    fetchVersion: string | null
    files: string[]
    musicMetasUpdatedAt: number | null
    musicMetasChecked: boolean
    updatedAt: number | null
  }
  | {
    type: "cleared"
    requestId: string
    region: SekaiRegion
  }
  | {
    type: "error"
    requestId: string
    region: SekaiRegion
    message: string
    /** Optional (older workers omit it); see SekaiDataWorkerErrorStage. */
    stage?: SekaiDataWorkerErrorStage
  }
