import {
  resolveCardAttrRoundIconUrl,
  resolveCharacterIconUrl,
  resolveUnitLogoUrl,
} from "@/shared/sekai/data-sources"
import { classifyAreaItemTarget, parseAreaItemLevels, type AreaItemTarget } from "@/shared/sekai/rules/area-items"
import { readSekaiUnit, SEKAI_UNITS } from "@/shared/sekai/rules/units"
import type { DeckRecommendEventAttr, DeckRecommendUnitType } from "./recommend-options"
import { DECK_RECOMMEND_EVENT_ATTRS } from "./saved-config"

/** `unknown`: an item for something the game added after this build. Its level can still be set. */
export type DeckRecommendAreaItemKind = "character" | "unit" | "attr" | "all" | "unknown"

/** The order of the sections in the override list. */
export const DECK_RECOMMEND_AREA_ITEM_KINDS: readonly DeckRecommendAreaItemKind[] = ["character", "unit", "attr", "all", "unknown"]

export type DeckRecommendAreaItemOption = {
  id: number
  value: string
  kind: DeckRecommendAreaItemKind
  areaId: number
  areaName: string | null
  areaSubName: string | null
  itemName: string | null
  maxLevel: number
  targetCharacterId: number | null
  targetUnit: DeckRecommendUnitType | null
  targetAttr: DeckRecommendEventAttr | null
  targetsAllCharacters: boolean
  targetsMultiUnit: boolean
  targetLabel: string | null
  iconUrl: string | null
}

type RawArea = {
  id?: number
  name?: string
  subName?: string
}

type RawAreaItem = {
  id?: number
  areaId?: number
  name?: string
}

type RawGameCharacter = {
  id?: number
  firstName?: string
  givenName?: string
  firstNameEnglish?: string
  givenNameEnglish?: string
}

type RawUnitProfile = {
  unit?: string
  unitProfileName?: string
  unitName?: string
}

type AreaItemTargetInfo = {
  kind: DeckRecommendAreaItemKind
  maxLevel: number
  targetCharacterId: number | null
  targetUnit: DeckRecommendUnitType | null
  targetAttr: DeckRecommendEventAttr | null
  /** What the master data calls a target this build does not know. */
  unknownTarget: string | null
  targetsAllCharacters: boolean
  targetsMultiUnit: boolean
}

type AreaInfo = {
  name: string | null
  subName: string | null
}

export function buildDeckRecommendAreaItemOptions(masterData: Record<string, unknown> | null): DeckRecommendAreaItemOption[] {
  const areaItems = Array.isArray(masterData?.areaItems) ? masterData.areaItems as RawAreaItem[] : []
  const targetInfoMap = buildAreaItemTargetInfoMap(masterData?.areaItemLevels)
  const areaInfoMap = buildAreaInfoMap(masterData?.areas)
  const characterNameMap = buildCharacterNameMap(masterData?.gameCharacters)
  const unitNameMap = buildUnitNameMap(masterData?.unitProfiles)

  return areaItems
    .map((item) => {
      const id = normalizePositiveInteger(item.id)
      const areaId = normalizePositiveInteger(item.areaId)
      if (!id || !areaId) {
        return null
      }

      const targetInfo = targetInfoMap.get(id)
      if (!targetInfo) {
        return null
      }

      const targetLabel = resolveTargetLabel(targetInfo, characterNameMap, unitNameMap)
      const areaInfo = areaInfoMap.get(areaId)

      return {
        id,
        value: String(id),
        kind: targetInfo.kind,
        areaId,
        areaName: areaInfo?.name ?? null,
        areaSubName: areaInfo?.subName ?? null,
        itemName: normalizeText(item.name),
        maxLevel: targetInfo.maxLevel,
        targetCharacterId: targetInfo.targetCharacterId,
        targetUnit: targetInfo.targetUnit,
        targetAttr: targetInfo.targetAttr,
        targetsAllCharacters: targetInfo.targetsAllCharacters,
        targetsMultiUnit: targetInfo.targetsMultiUnit,
        targetLabel,
        iconUrl: resolveAreaItemIconUrl(targetInfo),
      }
    })
    .filter((item): item is DeckRecommendAreaItemOption => item != null)
    .sort(compareAreaItemOptions)
}

/** Shared resolver, so this page gets the inline SVG emblems too. */
export function resolveUnitIconUrl(unit: DeckRecommendUnitType): string {
  return resolveUnitLogoUrl(unit)
}

/** Shared resolver, so this page shows the same round icon as everywhere else. */
export function resolveAreaItemAttrIconUrl(attr: DeckRecommendEventAttr): string {
  return resolveCardAttrRoundIconUrl(attr)
}

function buildAreaItemTargetInfoMap(rawAreaItemLevels: unknown): Map<number, AreaItemTargetInfo> {
  const map = new Map<number, AreaItemTargetInfo>()
  for (const row of parseAreaItemLevels(rawAreaItemLevels)) {
    const target = classifyAreaItemTarget(row)
    const existing = map.get(row.areaItemId)
    // The first row this build understands says what the item is.
    const targetInfo = existing != null && existing.kind !== "unknown" ? existing : createAreaItemTargetInfo(target)
    map.set(row.areaItemId, {
      ...targetInfo,
      maxLevel: Math.max(existing?.maxLevel ?? 0, row.level),
      // jp 7.0 has an item with two effects at each level: one for all
      // characters, another for mixed-unit decks.
      targetsAllCharacters: existing?.targetsAllCharacters === true || target.type === "all",
      targetsMultiUnit: existing?.targetsMultiUnit === true || target.type === "multi_unit",
    })
  }

  return map
}

function createAreaItemTargetInfo(target: AreaItemTarget): AreaItemTargetInfo {
  return {
    kind: target.type === "multi_unit" ? "all" : target.type,
    maxLevel: 0,
    targetCharacterId: target.type === "character" ? target.characterId : null,
    targetUnit: target.type === "unit" ? target.unit : null,
    targetAttr: target.type === "attr" ? target.attr : null,
    unknownTarget: target.type === "unknown" ? target.value || null : null,
    targetsAllCharacters: false,
    targetsMultiUnit: false,
  }
}

function buildAreaInfoMap(areas: unknown): Map<number, AreaInfo> {
  const map = new Map<number, AreaInfo>()
  if (!Array.isArray(areas)) {
    return map
  }

  for (const item of areas as RawArea[]) {
    const id = normalizePositiveInteger(item.id)
    if (id) {
      map.set(id, {
        name: normalizeText(item.name),
        subName: normalizeText(item.subName),
      })
    }
  }

  return map
}

function buildCharacterNameMap(characters: unknown): Map<number, string> {
  const map = new Map<number, string>()
  if (!Array.isArray(characters)) {
    return map
  }

  for (const item of characters as RawGameCharacter[]) {
    const id = normalizePositiveInteger(item.id)
    if (id) {
      map.set(id, resolveCharacterName(item, id))
    }
  }

  return map
}

function buildUnitNameMap(unitProfiles: unknown): Map<DeckRecommendUnitType, string> {
  const map = new Map<DeckRecommendUnitType, string>()
  if (!Array.isArray(unitProfiles)) {
    return map
  }

  for (const item of unitProfiles as RawUnitProfile[]) {
    const unit = readSekaiUnit(item.unit)
    const name = normalizeText(item.unitProfileName) ?? normalizeText(item.unitName)
    if (unit && name) {
      map.set(unit, name)
    }
  }

  return map
}

function resolveTargetLabel(
  targetInfo: AreaItemTargetInfo,
  characterNameMap: ReadonlyMap<number, string>,
  unitNameMap: ReadonlyMap<DeckRecommendUnitType, string>,
): string | null {
  if (targetInfo.targetCharacterId) {
    return characterNameMap.get(targetInfo.targetCharacterId) ?? `#${targetInfo.targetCharacterId}`
  }

  if (targetInfo.targetUnit) {
    return unitNameMap.get(targetInfo.targetUnit) ?? targetInfo.targetUnit
  }

  return targetInfo.targetAttr ?? targetInfo.unknownTarget
}

function resolveAreaItemIconUrl(targetInfo: AreaItemTargetInfo): string | null {
  if (targetInfo.targetCharacterId) {
    return resolveCharacterIconUrl(targetInfo.targetCharacterId)
  }

  if (targetInfo.targetUnit) {
    return resolveUnitIconUrl(targetInfo.targetUnit)
  }

  if (targetInfo.targetAttr) {
    return resolveAreaItemAttrIconUrl(targetInfo.targetAttr)
  }

  return null
}

function compareAreaItemOptions(left: DeckRecommendAreaItemOption, right: DeckRecommendAreaItemOption): number {
  return DECK_RECOMMEND_AREA_ITEM_KINDS.indexOf(left.kind) - DECK_RECOMMEND_AREA_ITEM_KINDS.indexOf(right.kind)
    || left.areaId - right.areaId
    || compareTargetOrder(left, right)
    || left.id - right.id
}

function compareTargetOrder(left: DeckRecommendAreaItemOption, right: DeckRecommendAreaItemOption): number {
  if (left.kind === "character" && right.kind === "character") {
    return (left.targetCharacterId ?? 0) - (right.targetCharacterId ?? 0)
  }

  if (left.kind === "unit" && right.kind === "unit") {
    return SEKAI_UNITS.indexOf(left.targetUnit ?? "light_sound") - SEKAI_UNITS.indexOf(right.targetUnit ?? "light_sound")
  }

  if (left.kind === "attr" && right.kind === "attr") {
    return DECK_RECOMMEND_EVENT_ATTRS.indexOf(left.targetAttr ?? "happy") - DECK_RECOMMEND_EVENT_ATTRS.indexOf(right.targetAttr ?? "happy")
  }

  return 0
}

function resolveCharacterName(character: RawGameCharacter, id: number): string {
  const localized = `${normalizeText(character.firstName) ?? ""}${normalizeText(character.givenName) ?? ""}`
  if (localized) {
    return localized
  }

  const english = [normalizeText(character.givenNameEnglish), normalizeText(character.firstNameEnglish)]
    .filter((part): part is string => Boolean(part))
    .join(" ")
  return english || `#${id}`
}

function normalizePositiveInteger(value: unknown): number | null {
  return typeof value === "number" && Number.isInteger(value) && value > 0 ? value : null
}

function normalizeText(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null
}
