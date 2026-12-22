import { markRaw } from "vue"
import { readSekaiMasterExtract, readSekaiMasterFiles } from "@/shared/sekai/cache"
import { CARDS_SLIM } from "@/shared/sekai/master-extracts"
import type { SekaiRegion } from "@/types"

/**
 * The master tables the deck page itself needs: card pickers, override
 * lists, result rendering and user-data preparation. The engine's full set
 * (~50 MB of JSON) stays inside the workers; the page only ever holds these.
 */
export const DECK_RECOMMEND_MAIN_THREAD_MASTER_FILES = [
  "cards",
  "cardEpisodes",
  "cardRarities",
  "characterRanks",
  "areaItemLevels",
  "areaItems",
  "areas",
  "gameCharacters",
  "gameCharacterUnits",
  "unitProfiles",
  "mysekaiGates",
  "mysekaiGateLevels",
  "eventTotalPowerLimits",
  "eventCardBonusLimits",
  "eventSkillScoreUpLimits",
] as const

/** The per-level power lists of the slim cards are for the card pages; here they would only take memory. */
export function dropCardParameters(cards: unknown): unknown {
  if (!Array.isArray(cards)) {
    return cards
  }
  return cards.map((card: unknown) => {
    if (card === null || typeof card !== "object" || Array.isArray(card)) {
      return card
    }
    return Object.fromEntries(Object.entries(card).filter(([field]) => field !== "cardParameters"))
  })
}

type CacheSlot = {
  key: string
  data: Record<string, unknown>
}

let cached: CacheSlot | null = null
const inflight = new Map<string, Promise<Record<string, unknown>>>()

function cacheKey(region: SekaiRegion, masterVersion: string): string {
  return `${region}:${masterVersion}`
}

/**
 * Reads the page-side tables for a region, one copy per master version.
 * The result is non-reactive (`markRaw`): it feeds pure builders and would
 * otherwise cost a proxy per card on first access.
 */
export function readDeckRecommendMainThreadMaster(
  region: SekaiRegion,
  masterVersion: string,
): Promise<Record<string, unknown>> {
  const key = cacheKey(region, masterVersion)
  if (cached?.key === key) {
    return Promise.resolve(cached.data)
  }

  let pending = inflight.get(key)
  if (!pending) {
    pending = loadMainThreadMaster(region, masterVersion)
      .then((data) => {
        cached = { key, data }
        return data
      })
      .finally(() => {
        inflight.delete(key)
      })
    inflight.set(key, pending)
  }
  return pending
}

export function peekDeckRecommendMainThreadMaster(region: SekaiRegion, masterVersion: string): Record<string, unknown> | null {
  return cached?.key === cacheKey(region, masterVersion) ? cached.data : null
}

/** Test seam. */
export function resetDeckRecommendMainThreadMasterCache(): void {
  cached = null
  inflight.clear()
}

async function loadMainThreadMaster(region: SekaiRegion, masterVersion: string): Promise<Record<string, unknown>> {
  const otherFiles = DECK_RECOMMEND_MAIN_THREAD_MASTER_FILES.filter((fileName) => fileName !== "cards")
  const [tables, cards] = await Promise.all([
    readSekaiMasterFiles(region, otherFiles, masterVersion),
    readSekaiMasterExtract(region, CARDS_SLIM, masterVersion),
  ])
  if (cards != null) {
    tables.cards = dropCardParameters(cards)
  }
  return markRaw(tables)
}
