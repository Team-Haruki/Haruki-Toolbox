import { normalizeCatalogNumber, normalizeCatalogRecords, normalizeCatalogString } from "../catalog"
import { isSekaiCardAttr, normalizeAttrName, type SekaiCardAttr } from "./attributes"
import { isSekaiUnit, normalizeUnitName, type SekaiUnit } from "./units"

/** Row from the `areaItemLevels` file. One level of an item can have several rows, one per effect. */
export type AreaItemLevel = {
  areaItemId: number
  level: number
  targetUnit: string
  targetCardAttr: string
  targetGameCharacterId: number
  power1BonusRate: number
}

export type AreaItemTarget =
  | { type: "character"; characterId: number }
  | { type: "unit"; unit: SekaiUnit }
  | { type: "attr"; attr: SekaiCardAttr }
  /** Every character. */
  | { type: "all" }
  /** Decks of characters from different units. */
  | { type: "multi_unit" }
  /** Not a target this build knows; `value` is what the row says ("" when it says nothing). */
  | { type: "unknown"; value: string }

export function parseAreaItemLevels(rawAreaItemLevels: unknown): AreaItemLevel[] {
  const levels: AreaItemLevel[] = []
  for (const record of normalizeCatalogRecords(rawAreaItemLevels)) {
    const areaItemId = normalizeCatalogNumber(record.areaItemId)
    const level = normalizeCatalogNumber(record.level)
    if (areaItemId == null || areaItemId <= 0 || level == null || level <= 0) {
      continue
    }

    levels.push({
      areaItemId,
      level,
      targetUnit: normalizeCatalogString(record.targetUnit),
      targetCardAttr: normalizeCatalogString(record.targetCardAttr),
      targetGameCharacterId: normalizeCatalogNumber(record.targetGameCharacterId) ?? 0,
      power1BonusRate: normalizeCatalogNumber(record.power1BonusRate) ?? 0,
    })
  }

  return levels
}

/** What one row boosts. A row names one target and says `any` in the other columns. */
export function classifyAreaItemTarget(
  row: Pick<AreaItemLevel, "targetUnit" | "targetCardAttr" | "targetGameCharacterId">,
): AreaItemTarget {
  const character = row.targetGameCharacterId > 0 ? `#${row.targetGameCharacterId}` : ""
  const unit = normalizeUnitName(row.targetUnit)
  const attr = normalizeAttrName(row.targetCardAttr)
  const targets = [character, unit, attr].filter(Boolean)
  if (targets.length > 1) {
    return { type: "unknown", value: targets.join(" + ") }
  }
  if (character) {
    return { type: "character", characterId: row.targetGameCharacterId }
  }
  if (unit === "multi_unit") {
    return { type: "multi_unit" }
  }
  if (isSekaiUnit(unit)) {
    return { type: "unit", unit }
  }
  if (isSekaiCardAttr(attr)) {
    return { type: "attr", attr }
  }
  // Everybody only when both columns say so: a row without targets is not understood.
  const isForAll = [row.targetUnit, row.targetCardAttr].every((target) => target.trim().toLowerCase() === "any")
  return isForAll ? { type: "all" } : { type: "unknown", value: targets.join("") }
}

/** Highest level the player owns of each area item, from the suite `userAreas` list. */
export function collectUserAreaItemLevels(rawUserAreas: unknown): Map<number, number> {
  const levels = new Map<number, number>()
  for (const area of normalizeCatalogRecords(rawUserAreas)) {
    for (const item of normalizeCatalogRecords(area.areaItems)) {
      const areaItemId = normalizeCatalogNumber(item.areaItemId)
      const level = normalizeCatalogNumber(item.level)
      if (areaItemId == null || areaItemId <= 0 || level == null) {
        continue
      }
      if (level > (levels.get(areaItemId) ?? 0)) {
        levels.set(areaItemId, level)
      }
    }
  }

  return levels
}
