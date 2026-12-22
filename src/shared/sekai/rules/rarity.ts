/** Card rarities, `cardRarityType` in the master data. */
export const CARD_RARITY_TYPES = [
  "rarity_1",
  "rarity_2",
  "rarity_3",
  "rarity_4",
  "rarity_birthday",
] as const

export type CardRarityType = (typeof CARD_RARITY_TYPES)[number]

export function isCardRarityType(value: unknown): value is CardRarityType {
  return typeof value === "string" && (CARD_RARITY_TYPES as readonly string[]).includes(value)
}

export function cardRarityHasTrainedArt(cardRarityType: string): boolean {
  return cardRarityType === "rarity_3" || cardRarityType === "rarity_4"
}

/** Stars drawn on the card; birthday cards wear a single ribbon instead. */
export function resolveCardRareCount(cardRarityType: string): number {
  if (cardRarityType === "rarity_birthday") {
    return 1
  }

  const match = cardRarityType.match(/\d+/)
  return match ? Number(match[0]) : 0
}

/** Weakest first, `cardRarities.seq` in the master data: birthday cards sit between 3 and 4 stars. */
const RARITY_ORDER = [
  "rarity_1",
  "rarity_2",
  "rarity_3",
  "rarity_birthday",
  "rarity_4",
] as const satisfies readonly CardRarityType[]

/** Sorts rarities from weak to strong; one the game adds ranks above the known ones, by its stars. */
export function resolveCardRarityRank(cardRarityType: string): number {
  const index = (RARITY_ORDER as readonly string[]).indexOf(cardRarityType)
  return index >= 0 ? index : RARITY_ORDER.length + resolveCardRareCount(cardRarityType)
}
