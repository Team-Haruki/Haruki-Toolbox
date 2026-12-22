import { normalizeCatalogNumber, normalizeCatalogRecords, normalizeCatalogString } from "../catalog"

export type CardRarityCaps = {
  /** The highest level a card of this rarity reaches, trained when it can be. */
  maxLevel: number | null
  /** The level only a trained card reaches; null for a rarity without training. */
  trainingMaxLevel: number | null
  maxSkillLevel: number | null
}

/** Level and skill caps per rarity of the server's `cardRarities`, rarities this build does not know included. */
export function readCardRarityCaps(rawCardRarities: unknown): ReadonlyMap<string, CardRarityCaps> {
  const caps = new Map<string, CardRarityCaps>()
  for (const record of normalizeCatalogRecords(rawCardRarities)) {
    const rarity = normalizeCatalogString(record.cardRarityType)
    if (!rarity) {
      continue
    }
    const trainingMaxLevel = readCap(record.trainingMaxLevel)
    caps.set(rarity, {
      maxLevel: trainingMaxLevel ?? readCap(record.maxLevel),
      trainingMaxLevel,
      maxSkillLevel: readCap(record.maxSkillLevel),
    })
  }
  return caps
}

function readCap(value: unknown): number | null {
  const cap = normalizeCatalogNumber(value)
  return cap != null && Number.isInteger(cap) && cap > 0 ? cap : null
}
