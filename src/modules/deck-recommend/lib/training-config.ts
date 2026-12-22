import { CARD_RARITY_TYPES, type CardRarityType } from "@/shared/sekai/rules/rarity"

export type DeckRecommendRarity = CardRarityType

export type CardTrainingConfig = {
  rarity: DeckRecommendRarity
  disabled: boolean
  maxLevel: boolean
  episodesRead: boolean
  maxMasterRank: boolean
  maxSkillLevel: boolean
  mySekaiCanvas: boolean
}

export const DECK_RECOMMEND_RARITIES: readonly DeckRecommendRarity[] = CARD_RARITY_TYPES

const DEFAULT_MAXED_RARITIES = new Set<DeckRecommendRarity>(["rarity_1", "rarity_2", "rarity_3"])

export function createDefaultCardTrainingConfig(): CardTrainingConfig[] {
  return DECK_RECOMMEND_RARITIES.map((rarity) => {
    const lowRarity = DEFAULT_MAXED_RARITIES.has(rarity)
    return {
      rarity,
      disabled: false,
      maxLevel: true,
      episodesRead: true,
      maxMasterRank: lowRarity,
      maxSkillLevel: lowRarity,
      mySekaiCanvas: true,
    }
  })
}

export function resolveRarityStarCount(rarity: DeckRecommendRarity): number {
  if (rarity === "rarity_birthday") {
    return 0
  }

  return Number(rarity.replace("rarity_", ""))
}
