import type { Ref } from "vue"
import type { SekaiRegion } from "@/types"
import {
  normalizeCatalogMasterCard,
  normalizeCatalogNumber,
  normalizeCatalogRecords,
  normalizeCatalogString,
  pushCatalogGroup,
  type CatalogMasterCard,
} from "@/shared/sekai/catalog"
import { CARDS_SLIM } from "@/shared/sekai/master-extracts"
import { reportUncoveredFields, reportUnknownMembers, requireReadableRows } from "@/shared/sekai/master-shape"
import { isSekaiCardAttr } from "@/shared/sekai/rules/attributes"
import { isCardRarityType } from "@/shared/sekai/rules/rarity"
import { useCatalogResource, type CatalogResource } from "@/shared/sekai/use-catalog-resource"

/**
 * Everything a page needs from a card, built once per master version from the
 * slim copy of `cards.json` so list, detail, event, gacha and music pages
 * never read it again: compact card records, per-card extras and the
 * level→power tables. The rows have no other reader and are dropped after the
 * build.
 */
export const CARDS_INDEX_KEY = "cards/index"
export const CARDS_INDEX_FILES = ["cards", "cardSupplies"] as const

export type CardPowerBonus = {
  p1: number
  p2: number
  p3: number
}

export type CardIndexExtras = {
  gachaPhrase: string | null
  flavorText: string | null
  /** Bloom Fes cards switch to a second skill after special training. */
  specialTrainingSkillId: number | null
  specialTrainingSkillName: string | null
  /** Fixed power added by special training (per parameter). */
  specialTrainingPowerBonus: CardPowerBonus
  /** Nuverse dumps: when the card entered the archive; null elsewhere. */
  archivePublishedAt: number | null
}

/** `cardParameters` re-shaped as arrays indexed by `level - 1`. */
export type CardPowerTable = {
  /** Highest level present in the table (50 for 3★ trained, 60 for 4★ trained…). */
  maxLevel: number
  p1: number[]
  p2: number[]
  p3: number[]
}

export type CardsIndex = {
  /** Every card, in id order. */
  list: CatalogMasterCard[]
  byId: Map<number, CatalogMasterCard>
  byCharacter: Map<number, CatalogMasterCard[]>
  /** `cardSupplyId` → `cardSupplyType`. */
  supplyTypeMap: Map<number, string>
  extrasById: Map<number, CardIndexExtras>
  powerTables: Map<number, CardPowerTable>
}

/** `-` is the master-data convention for "no text". */
function normalizeMasterText(value: unknown): string | null {
  const text = normalizeCatalogString(value)
  return text && text !== "-" ? text : null
}

type PowerColumn = "p1" | "p2" | "p3"

function powerColumnOf(parameterType: string): PowerColumn | null {
  switch (parameterType) {
    case "param1":
      return "p1"
    case "param2":
      return "p2"
    case "param3":
      return "p3"
    default:
      return null
  }
}

/** `cardParameters` rows → per-parameter power by level index (level 1 at index 0). */
function collectPowerColumns(raw: unknown): Record<PowerColumn, number[]> {
  const columns: Record<PowerColumn, number[]> = { p1: [], p2: [], p3: [] }
  if (raw != null && typeof raw === "object" && !Array.isArray(raw)) {
    // The slim copy, like tw/kr/cn, has one list per parameter in level order.
    for (const [parameterType, powers] of Object.entries(raw)) {
      const column = powerColumnOf(parameterType)
      if (column && Array.isArray(powers)) {
        powers.forEach((value, index) => {
          const power = normalizeCatalogNumber(value)
          if (power != null) columns[column][index] = power
        })
      }
    }
    return columns
  }
  for (const row of normalizeCatalogRecords(raw)) {
    const level = normalizeCatalogNumber(row.cardLevel)
    const power = normalizeCatalogNumber(row.power)
    const column = powerColumnOf(normalizeCatalogString(row.cardParameterType))
    if (!level || level < 1 || power == null || !column) {
      continue
    }
    columns[column][level - 1] = power
  }
  return columns
}

/** Fills gaps (missing levels) with the previous value so lookups are total. */
function fillPowerGaps(table: number[], maxLevel: number) {
  let last = 0
  for (let index = 0; index < maxLevel; index += 1) {
    if (table[index] == null) {
      table[index] = last
    } else {
      last = table[index]
    }
  }
}

function normalizePowerTable(raw: unknown): CardPowerTable | null {
  const { p1, p2, p3 } = collectPowerColumns(raw)
  const maxLevel = Math.max(p1.length, p2.length, p3.length)
  if (maxLevel === 0) {
    return null
  }
  for (const table of [p1, p2, p3]) {
    fillPowerGaps(table, maxLevel)
  }
  return { maxLevel, p1, p2, p3 }
}

function normalizeCardExtras(record: Record<string, unknown>): CardIndexExtras {
  return {
    gachaPhrase: normalizeMasterText(record.gachaPhrase),
    flavorText: normalizeMasterText(record.flavorText),
    specialTrainingSkillId: normalizeCatalogNumber(record.specialTrainingSkillId),
    specialTrainingSkillName: normalizeMasterText(record.specialTrainingSkillName),
    specialTrainingPowerBonus: {
      p1: normalizeCatalogNumber(record.specialTrainingPower1BonusFixed) ?? 0,
      p2: normalizeCatalogNumber(record.specialTrainingPower2BonusFixed) ?? 0,
      p3: normalizeCatalogNumber(record.specialTrainingPower3BonusFixed) ?? 0,
    },
    archivePublishedAt: normalizeCatalogNumber(record.archivePublishedAt),
  }
}

export function buildCardSupplyTypeMap(rawCardSupplies: unknown): Map<number, string> {
  const map = new Map<number, string>()
  for (const record of normalizeCatalogRecords(rawCardSupplies)) {
    const id = normalizeCatalogNumber(record.id)
    const supplyType = normalizeCatalogString(record.cardSupplyType)
    if (id && supplyType) {
      map.set(id, supplyType)
    }
  }

  return map
}

export function buildCardsIndex(files: Record<string, unknown>): CardsIndex {
  const list: CatalogMasterCard[] = []
  const byId = new Map<number, CatalogMasterCard>()
  const byCharacter = new Map<number, CatalogMasterCard[]>()
  const extrasById = new Map<number, CardIndexExtras>()
  const powerTables = new Map<number, CardPowerTable>()

  for (const record of normalizeCatalogRecords(files.cards)) {
    const card = normalizeCatalogMasterCard(record)
    if (!card) {
      continue
    }
    list.push(card)
    byId.set(card.id, card)
    if (card.characterId != null) {
      pushCatalogGroup(byCharacter, card.characterId, card)
    }
    extrasById.set(card.id, normalizeCardExtras(record))
    const table = normalizePowerTable(record.cardParameters)
    if (table) {
      powerTables.set(card.id, table)
    }
  }

  requireReadableRows("cards", files.cards, list.length)
  reportUncoveredFields("cards", list, {
    characterId: (card) => card.characterId != null,
    cardRarityType: (card) => card.cardRarityType !== "",
    attr: (card) => card.attr !== "",
    skillId: (card) => card.skillId != null,
    cardParameters: (card) => powerTables.has(card.id),
  })
  reportUnknownMembers("cards.attr", list.flatMap((card) => card.attr || []), isSekaiCardAttr)
  reportUnknownMembers("cards.cardRarityType", list.flatMap((card) => card.cardRarityType || []), isCardRarityType)

  list.sort((a, b) => a.id - b.id)
  for (const group of byCharacter.values()) {
    group.sort((a, b) => a.id - b.id)
  }

  return {
    list,
    byId,
    byCharacter,
    supplyTypeMap: buildCardSupplyTypeMap(files.cardSupplies),
    extrasById,
    powerTables,
  }
}

/** `enabled` holds the table back while a page still loads what it is about. */
export function useCardsIndex(region: Ref<SekaiRegion | null>, enabled?: Ref<boolean>): CatalogResource<CardsIndex> {
  return useCatalogResource(region, CARDS_INDEX_KEY, CARDS_INDEX_FILES, buildCardsIndex, {
    keepRaw: false,
    extracts: [CARDS_SLIM],
    enabled,
  })
}
