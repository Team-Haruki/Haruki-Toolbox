import { resolveCardAttrRoundIconUrl, resolveSekaiCardThumbnailUrl } from "@/shared/sekai/data-sources"
import { readSekaiCardAttr } from "@/shared/sekai/rules/attributes"
import { readCardRarityCaps } from "@/shared/sekai/rules/rarity-caps"
import { isCardRarityType } from "@/shared/sekai/rules/rarity"
import { isSekaiUnit, normalizeUnitName, resolveCardUnits } from "@/shared/sekai/rules/units"
import type { SekaiAssetEndpointPreference } from "@/shared/sekai/types"
import type { SekaiRegion } from "@/types"
import type { DeckRecommendEventAttr, DeckRecommendUnitType } from "./recommend-options"
import type { DeckRecommendRarity } from "./training-config"

export type DeckRecommendMasterCardOption = {
  id: number
  value: string
  label: string
  description: string
  characterId: number | null
  characterName: string | null
  characterColorCode: string | null
  /** The unit on the card's tag: the one a Virtual Singer's card supports, else the character's. */
  unit: string | null
  /** Every unit the card counts for (see `resolveCardUnits`); what a unit filter asks. */
  units: readonly string[]
  unitProfileName: string | null
  unitColorCode: string | null
  /** The master data's name, also for a rarity this build does not know. */
  rarity: string | null
  attr: DeckRecommendEventAttr | null
  /** Null while the server's `cardRarities` does not say. */
  maxLevel: number | null
  maxSkillLevel: number | null
  canSpecialTrain: boolean
  thumbnailUrl: string | null
  attrIconUrl: string | null
  keywords: string[]
}

type RawCard = {
  id?: number
  seq?: number
  characterId?: number
  cardRarityType?: string
  attr?: string
  supportUnit?: string
  prefix?: string
  assetbundleName?: string
}

type RawGameCharacter = {
  id?: number
  unit?: string
  firstName?: string
  givenName?: string
  firstNameRuby?: string
  givenNameRuby?: string
  firstNameEnglish?: string
  givenNameEnglish?: string
}

type RawGameCharacterUnit = {
  gameCharacterId?: number
  colorCode?: string
}

type RawUnitProfile = {
  unit?: string
  unitProfileName?: string
  unitName?: string
  colorCode?: string
}

type MasterCharacterInfo = {
  name: string | null
  unit: string
  colorCode: string | null
  keywords: string[]
}

type MasterUnitProfileInfo = {
  name: string | null
  colorCode: string | null
  keywords: string[]
}

const UNIT_SEARCH_ALIASES: Readonly<Record<DeckRecommendUnitType, readonly string[]>> = {
  light_sound: ["Leo/need", "ln", "l/n", "レオニ", "星团", "星團"],
  idol: ["MORE MORE JUMP!", "MORE MORE JUMP！", "mmj", "モモジャン", "偶像"],
  street: ["Vivid BAD SQUAD", "vbs", "ビビバス", "街头", "街頭"],
  theme_park: ["Wonderlands×Showtime", "Wonderlands x Showtime", "Wonderlands Showtime", "wxs", "ws", "ワンダショ", "游乐园", "遊樂園"],
  school_refusal: ["25時、ナイトコードで。", "Nightcord at 25:00", "Nightcord", "n25", "25ji", "25时", "25點", "ニーゴ"],
  piapro: ["Virtual Singer", "VIRTUAL SINGER", "vs", "バーチャルシンガー", "虚拟歌手", "虛擬歌手"],
}

const ATTR_SEARCH_ALIASES: Readonly<Record<DeckRecommendEventAttr, readonly string[]>> = {
  happy: ["Happy", "橙", "橙色", "orange"],
  cute: ["Cute", "粉", "粉色", "pink"],
  cool: ["Cool", "蓝", "藍", "蓝色", "藍色", "blue"],
  pure: ["Pure", "绿", "綠", "绿色", "綠色", "green"],
  mysterious: ["Mysterious", "紫", "紫色", "purple"],
}

const RARITY_SEARCH_ALIASES: Readonly<Record<DeckRecommendRarity, readonly string[]>> = {
  rarity_1: ["1星", "一星", "★1", "star1"],
  rarity_2: ["2星", "二星", "★2", "star2"],
  rarity_3: ["3星", "三星", "★3", "star3"],
  rarity_4: ["4星", "四星", "★4", "star4"],
  rarity_birthday: ["生日", "Birthday", "birthday", "bd"],
}

export function buildMasterCardOptions(
  masterData: Record<string, unknown> | null,
  region: SekaiRegion,
  assetEndpoint: SekaiAssetEndpointPreference,
): DeckRecommendMasterCardOption[] {
  const cards = Array.isArray(masterData?.cards) ? masterData.cards as RawCard[] : []
  const capsByRarity = readCardRarityCaps(masterData?.cardRarities)
  const characterInfoMap = buildCharacterInfoMap(masterData?.gameCharacters, masterData?.gameCharacterUnits)
  const unitProfileMap = buildUnitProfileMap(masterData?.unitProfiles)

  return cards
    .map((card): DeckRecommendMasterCardOption | null => {
      const id = normalizePositiveInteger(card.id)
      if (!id) {
        return null
      }

      const rarity = normalizeText(card.cardRarityType)
      const attr = readSekaiCardAttr(card.attr)
      const caps = rarity ? capsByRarity.get(rarity) : undefined
      const canSpecialTrain = caps?.trainingMaxLevel != null
      const seq = normalizePositiveInteger(card.seq)
      const characterId = normalizePositiveInteger(card.characterId)
      const characterInfo = characterId ? characterInfoMap.get(characterId) ?? null : null
      const characterName = characterInfo?.name ?? null
      const characterColorCode = characterInfo?.colorCode ?? null
      const units = resolveCardUnits(characterInfo?.unit, card.supportUnit)
      const unit = units.at(-1) ?? null
      const unitProfile = unit ? unitProfileMap.get(unit) ?? null : null
      const unitProfileName = unitProfile?.name ?? null
      const unitColorCode = unitProfile?.colorCode ?? null
      const prefix = normalizeText(card.prefix)
      const assetbundleName = normalizeText(card.assetbundleName)
      const label = prefix ? `${prefix} (#${id})` : `#${id}`
      const description = [
        rarity,
        attr,
        unitProfileName ?? unit,
      ].filter(Boolean).join(" / ")

      return {
        id,
        value: String(id),
        label,
        description,
        characterId,
        characterName,
        characterColorCode,
        unit,
        units,
        unitProfileName,
        unitColorCode,
        rarity,
        attr,
        maxLevel: caps?.maxLevel ?? null,
        maxSkillLevel: caps?.maxSkillLevel ?? null,
        canSpecialTrain,
        thumbnailUrl: assetbundleName
          ? resolveSekaiCardThumbnailUrl(region, assetbundleName, canSpecialTrain, assetEndpoint)
          : null,
        attrIconUrl: attr ? resolveCardAttrRoundIconUrl(attr) : null,
        keywords: uniqueKeywords([
          String(id),
          `#${id}`,
          seq ? String(seq) : "",
          prefix ?? "",
          assetbundleName ?? "",
          rarity ?? "",
          ...(isCardRarityType(rarity) ? RARITY_SEARCH_ALIASES[rarity] : []),
          attr ?? "",
          ...(attr ? ATTR_SEARCH_ALIASES[attr] : []),
          ...units.flatMap((cardUnit) => unitProfileMap.get(cardUnit)?.keywords ?? unitKeywords(cardUnit)),
          characterName ?? "",
          ...(characterInfo?.keywords ?? []),
          characterId ? String(characterId) : "",
          characterId ? `#${characterId}` : "",
        ]),
      }
    })
    .filter((item): item is DeckRecommendMasterCardOption => item != null)
    .sort((a, b) => a.id - b.id)
}

function unitKeywords(unit: string): readonly string[] {
  return isSekaiUnit(unit) ? [unit, ...UNIT_SEARCH_ALIASES[unit]] : [unit]
}

function buildUnitProfileMap(rawUnitProfiles: unknown): Map<string, MasterUnitProfileInfo> {
  const map = new Map<string, MasterUnitProfileInfo>()
  if (!Array.isArray(rawUnitProfiles)) {
    return map
  }

  for (const item of rawUnitProfiles as RawUnitProfile[]) {
    const unit = normalizeUnitName(item.unit)
    const name = normalizeText(item.unitProfileName) ?? normalizeText(item.unitName)
    if (unit) {
      map.set(unit, {
        name,
        colorCode: normalizeColorCode(item.colorCode),
        keywords: uniqueKeywords([
          name,
          normalizeText(item.unitName),
          ...unitKeywords(unit),
        ]),
      })
    }
  }
  return map
}

function buildCharacterInfoMap(rawCharacters: unknown, rawCharacterUnits: unknown): Map<number, MasterCharacterInfo> {
  const colorMap = buildCharacterColorMap(rawCharacterUnits)
  const map = new Map<number, MasterCharacterInfo>()
  if (!Array.isArray(rawCharacters)) {
    return map
  }

  for (const item of rawCharacters as RawGameCharacter[]) {
    const id = normalizePositiveInteger(item.id)
    const unit = normalizeUnitName(item.unit)
    const name = id ? resolveCharacterName(item, id) : null
    if (id) {
      map.set(id, {
        name,
        unit,
        colorCode: colorMap.get(id) ?? null,
        keywords: buildCharacterKeywords(item, id, name),
      })
    }
  }
  return map
}

function buildCharacterColorMap(rawCharacterUnits: unknown): Map<number, string> {
  const map = new Map<number, string>()
  if (!Array.isArray(rawCharacterUnits)) {
    return map
  }

  for (const item of rawCharacterUnits as RawGameCharacterUnit[]) {
    const characterId = normalizePositiveInteger(item.gameCharacterId)
    const colorCode = normalizeColorCode(item.colorCode)
    if (characterId && colorCode && !map.has(characterId)) {
      map.set(characterId, colorCode)
    }
  }
  return map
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

function buildCharacterKeywords(character: RawGameCharacter, id: number, name: string | null): string[] {
  const firstName = normalizeText(character.firstName)
  const givenName = normalizeText(character.givenName)
  const firstNameRuby = normalizeText(character.firstNameRuby)
  const givenNameRuby = normalizeText(character.givenNameRuby)
  const firstNameEnglish = normalizeText(character.firstNameEnglish)
  const givenNameEnglish = normalizeText(character.givenNameEnglish)

  return uniqueKeywords([
    String(id),
    `#${id}`,
    name,
    firstName,
    givenName,
    joinText([firstName, givenName], ""),
    joinText([firstNameRuby, givenNameRuby], ""),
    joinText([firstNameRuby, givenNameRuby], " "),
    firstNameRuby,
    givenNameRuby,
    joinText([givenNameEnglish, firstNameEnglish], " "),
    joinText([firstNameEnglish, givenNameEnglish], " "),
    joinText([givenNameEnglish, firstNameEnglish], ""),
    joinText([firstNameEnglish, givenNameEnglish], ""),
    firstNameEnglish,
    givenNameEnglish,
  ])
}

function joinText(parts: readonly (string | null | undefined)[], separator: string): string | null {
  const normalized = parts.filter((part): part is string => Boolean(part))
  return normalized.length > 0 ? normalized.join(separator) : null
}

function uniqueKeywords(values: readonly (string | null | undefined)[]): string[] {
  return [...new Set(values.map((value) => normalizeText(value)).filter((value): value is string => Boolean(value)))]
}

function normalizePositiveInteger(value: unknown): number | null {
  if (typeof value !== "number" || !Number.isInteger(value) || value <= 0) {
    return null
  }

  return value
}

function normalizeText(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null
}

function normalizeColorCode(value: unknown): string | null {
  if (typeof value !== "string") {
    return null
  }

  const normalized = value.trim()
  return /^#[0-9a-f]{6}$/i.test(normalized) ? normalized : null
}
