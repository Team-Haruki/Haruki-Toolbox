import { normalizeCatalogNumber, normalizeCatalogRecords } from "@/shared/sekai/catalog"
import { classifyAreaItemTarget, type AreaItemLevel } from "@/shared/sekai/rules/area-items"
import { SEKAI_CARD_ATTRS, type SekaiCardAttr } from "@/shared/sekai/rules/attributes"
import { listRosterIds } from "@/shared/sekai/rules/roster"
import { compareUnits, SEKAI_UNITS, VIRTUAL_SINGER_UNIT } from "@/shared/sekai/rules/units"

/** Row from the `characterRanks` masterdata file. */
export type CharacterRankBonusMaster = {
  characterId: number
  characterRank: number
  power1BonusRate: number
}

/** Row from the `mysekaiGateLevels` masterdata file. */
export type MysekaiGateLevelMaster = {
  mysekaiGateId: number
  level: number
  powerBonusRate: number
}

/** Normalized entry from the suite `userMysekaiGates` list. */
export type UserMysekaiGate = {
  mysekaiGateId: number
  mysekaiGateLevel: number
}

/** Normalized entry from `userMysekaiFixtureGameCharacterPerformanceBonuses`. */
export type UserMysekaiFixtureBonus = {
  gameCharacterId: number
  totalBonusRate: number
}

/** Normalized entry from the suite `userCharacters` list. */
export type UserCharacterRank = {
  characterId: number
  characterRank: number
}

export type CharacterPowerBonus = {
  characterId: number
  areaItem: number
  rank: number
  fixture: number
  total: number
}

export type UnitPowerBonus = {
  /** Raw name for a unit this build does not know. */
  unit: string
  areaItem: number
  gate: number
  total: number
}

export type AttrPowerBonus = {
  attr: SekaiCardAttr
  areaItem: number
  total: number
}

/** Tolerantly parses the `characterRanks` masterdata list. */
export function normalizeCharacterRankBonuses(raw: unknown): CharacterRankBonusMaster[] {
  const ranks: CharacterRankBonusMaster[] = []
  for (const record of normalizeCatalogRecords(raw)) {
    const characterId = normalizeCatalogNumber(record.characterId)
    const characterRank = normalizeCatalogNumber(record.characterRank)
    if (characterId == null || characterRank == null) {
      continue
    }

    ranks.push({
      characterId,
      characterRank,
      power1BonusRate: normalizeCatalogNumber(record.power1BonusRate) ?? 0,
    })
  }

  return ranks
}

/** Tolerantly parses the `mysekaiGateLevels` masterdata list. */
export function normalizeMysekaiGateLevels(raw: unknown): MysekaiGateLevelMaster[] {
  const levels: MysekaiGateLevelMaster[] = []
  for (const record of normalizeCatalogRecords(raw)) {
    const mysekaiGateId = normalizeCatalogNumber(record.mysekaiGateId)
    const level = normalizeCatalogNumber(record.level)
    if (mysekaiGateId == null || level == null) {
      continue
    }

    levels.push({
      mysekaiGateId,
      level,
      powerBonusRate: normalizeCatalogNumber(record.powerBonusRate) ?? 0,
    })
  }

  return levels
}

/** Tolerantly parses the suite `userMysekaiGates` list. */
export function normalizeUserMysekaiGates(raw: unknown): UserMysekaiGate[] {
  const gates: UserMysekaiGate[] = []
  for (const record of normalizeCatalogRecords(raw)) {
    const mysekaiGateId = normalizeCatalogNumber(record.mysekaiGateId)
    if (mysekaiGateId == null) {
      continue
    }

    gates.push({
      mysekaiGateId,
      mysekaiGateLevel: normalizeCatalogNumber(record.mysekaiGateLevel) ?? 0,
    })
  }

  return gates
}

/** Tolerantly parses `userMysekaiFixtureGameCharacterPerformanceBonuses`. */
export function normalizeUserMysekaiFixtureBonuses(raw: unknown): UserMysekaiFixtureBonus[] {
  const bonuses: UserMysekaiFixtureBonus[] = []
  for (const record of normalizeCatalogRecords(raw)) {
    const gameCharacterId = normalizeCatalogNumber(record.gameCharacterId)
    if (gameCharacterId == null) {
      continue
    }

    bonuses.push({
      gameCharacterId,
      totalBonusRate: normalizeCatalogNumber(record.totalBonusRate) ?? 0,
    })
  }

  return bonuses
}

/** Tolerantly parses the suite `userCharacters` list. */
export function normalizeUserCharacterRanks(raw: unknown): UserCharacterRank[] {
  const characters: UserCharacterRank[] = []
  for (const record of normalizeCatalogRecords(raw)) {
    const characterId = normalizeCatalogNumber(record.characterId)
    if (characterId == null) {
      continue
    }

    characters.push({
      characterId,
      characterRank: normalizeCatalogNumber(record.characterRank) ?? 0,
    })
  }

  return characters
}

export type BuildPowerBonusesInput = {
  /** The server's characters; the known ones without a unit of their own while the master data is not loaded. */
  characters?: Iterable<{ id: number; unit: string | null }>
  /** Highest owned level per area item (see `collectUserAreaItemLevels`). */
  userAreaItemLevels: ReadonlyMap<number, number>
  areaItemLevels: readonly AreaItemLevel[]
  userCharacters: readonly UserCharacterRank[]
  characterRanks: readonly CharacterRankBonusMaster[]
  mysekaiGateLevels?: readonly MysekaiGateLevelMaster[]
  /** Gate id → boosted unit (see `readMysekaiGateUnits`). */
  mysekaiGateUnits?: ReadonlyMap<number, string>
  userMysekaiGates?: readonly UserMysekaiGate[]
  userMysekaiFixtureBonuses?: readonly UserMysekaiFixtureBonus[]
}

/** A bonus the player owns for a target that has no row on the page. */
export type UnresolvedPowerBonus = {
  target: string
  rate: number
}

export type PowerBonusResult = {
  characters: CharacterPowerBonus[]
  units: UnitPowerBonus[]
  attrs: AttrPowerBonus[]
  /** The unconditional rate is included in every character's area-item total. */
  allCharacterAreaItem: number
  /** Available conditional rate only; requires a deck to resolve stacking. */
  multiUnitAreaItem: number
  /** What the game added and this build cannot place; missing from every total above. */
  unresolved: UnresolvedPowerBonus[]
}

type MutablePowerBonuses = {
  characters: Map<number, CharacterPowerBonus>
  units: Map<string, UnitPowerBonus>
  attrs: Map<SekaiCardAttr, AttrPowerBonus>
  allCharacterAreaItem: number
  multiUnitAreaItem: number
  unresolved: Map<string, number>
}

function createMutablePowerBonuses(input: BuildPowerBonusesInput): MutablePowerBonuses {
  const roster = [...input.characters ?? []]
  const characters = new Map<number, CharacterPowerBonus>()
  for (const characterId of listRosterIds(roster.map((character) => character.id))) {
    characters.set(characterId, { characterId, areaItem: 0, rank: 0, fixture: 0, total: 0 })
  }

  const units = new Map<string, UnitPowerBonus>()
  const rosterUnits = roster.flatMap((character) => character.unit ?? [])
  for (const unit of [...new Set([...SEKAI_UNITS, ...rosterUnits])].sort(compareUnits)) {
    units.set(unit, { unit, areaItem: 0, gate: 0, total: 0 })
  }

  const attrs = new Map<SekaiCardAttr, AttrPowerBonus>()
  for (const attr of SEKAI_CARD_ATTRS) {
    attrs.set(attr, { attr, areaItem: 0, total: 0 })
  }

  return { characters, units, attrs, allCharacterAreaItem: 0, multiUnitAreaItem: 0, unresolved: new Map() }
}

function addUnresolved(bonuses: MutablePowerBonuses, target: string, rate: number): void {
  if (rate > 0) {
    bonuses.unresolved.set(target, (bonuses.unresolved.get(target) ?? 0) + rate)
  }
}

function addCharacterBonus(
  bonuses: MutablePowerBonuses,
  characterId: number,
  source: "areaItem" | "rank" | "fixture",
  rate: number,
): void {
  const bonus = bonuses.characters.get(characterId)
  if (bonus) {
    bonus[source] += rate
  } else {
    addUnresolved(bonuses, `#${characterId}`, rate)
  }
}

function addUnitBonus(bonuses: MutablePowerBonuses, unit: string, source: "areaItem" | "gate", rate: number): void {
  const bonus = bonuses.units.get(unit)
  if (bonus) {
    bonus[source] += rate
  } else {
    addUnresolved(bonuses, unit, rate)
  }
}

function buildAreaItemLevelIndex(levels: readonly AreaItemLevel[]): Map<string, AreaItemLevel[]> {
  const index = new Map<string, AreaItemLevel[]>()
  for (const level of levels) {
    const key = `${level.areaItemId}:${level.level}`
    const effects = index.get(key) ?? []
    effects.push(level)
    index.set(key, effects)
  }
  return index
}

function addAreaItemBonus(level: AreaItemLevel, bonuses: MutablePowerBonuses): void {
  const rate = level.power1BonusRate
  const target = classifyAreaItemTarget(level)
  switch (target.type) {
    case "character":
      addCharacterBonus(bonuses, target.characterId, "areaItem", rate)
      return
    case "unit":
      addUnitBonus(bonuses, target.unit, "areaItem", rate)
      return
    case "attr":
      bonuses.attrs.get(target.attr)!.areaItem += rate
      return
    case "all":
      bonuses.allCharacterAreaItem += rate
      for (const bonus of bonuses.characters.values()) {
        bonus.areaItem += rate
      }
      return
    // A deck condition, not a seventh unit. This overview has no deck and
    // cannot decide its interaction with same-unit bonuses.
    case "multi_unit":
      bonuses.multiUnitAreaItem += rate
      return
    case "unknown":
      // Possibly a unit only the server's own tables know.
      addUnitBonus(bonuses, target.value || `areaItem ${level.areaItemId}`, "areaItem", rate)
  }
}

function applyAreaItemBonuses(input: BuildPowerBonusesInput, bonuses: MutablePowerBonuses): void {
  const levelIndex = buildAreaItemLevelIndex(input.areaItemLevels)
  for (const [areaItemId, itemLevel] of input.userAreaItemLevels) {
    if (itemLevel <= 0) {
      continue
    }

    for (const level of levelIndex.get(`${areaItemId}:${itemLevel}`) ?? []) {
      addAreaItemBonus(level, bonuses)
    }
  }
}

function buildCharacterRankIndex(ranks: readonly CharacterRankBonusMaster[]): Map<string, CharacterRankBonusMaster> {
  const index = new Map<string, CharacterRankBonusMaster>()
  for (const rank of ranks) {
    index.set(`${rank.characterId}:${rank.characterRank}`, rank)
  }
  return index
}

function applyCharacterRankBonuses(input: BuildPowerBonusesInput, bonuses: MutablePowerBonuses): void {
  const rankIndex = buildCharacterRankIndex(input.characterRanks)
  for (const character of input.userCharacters) {
    const rank = rankIndex.get(`${character.characterId}:${character.characterRank}`)
    if (rank) {
      addCharacterBonus(bonuses, character.characterId, "rank", rank.power1BonusRate)
    }
  }
}

function applyFixtureBonuses(input: BuildPowerBonusesInput, bonuses: MutablePowerBonuses): void {
  for (const fixture of input.userMysekaiFixtureBonuses ?? []) {
    addCharacterBonus(bonuses, fixture.gameCharacterId, "fixture", fixture.totalBonusRate * 0.1)
  }
}

function buildGateLevelIndex(levels: readonly MysekaiGateLevelMaster[]): Map<string, MysekaiGateLevelMaster> {
  const index = new Map<string, MysekaiGateLevelMaster>()
  for (const level of levels) {
    index.set(`${level.mysekaiGateId}:${level.level}`, level)
  }
  return index
}

function applyGateBonuses(input: BuildPowerBonusesInput, bonuses: MutablePowerBonuses): void {
  const levelIndex = buildGateLevelIndex(input.mysekaiGateLevels ?? [])
  let highestGateLevel = -1
  let highestGateBonus = 0
  for (const gate of input.userMysekaiGates ?? []) {
    const level = levelIndex.get(`${gate.mysekaiGateId}:${gate.mysekaiGateLevel}`)
    // The client selects the highest owned level first, then looks up its
    // rate. A shuffle gate has no level row and contributes zero.
    if (gate.mysekaiGateLevel > highestGateLevel) {
      highestGateLevel = gate.mysekaiGateLevel
      highestGateBonus = level?.powerBonusRate ?? 0
    }
    if (!level) {
      continue
    }

    // "" is a gate of no single unit: it only takes part in the rule above.
    const unit = input.mysekaiGateUnits?.get(gate.mysekaiGateId) ?? `mysekaiGate ${gate.mysekaiGateId}`
    if (unit) {
      addUnitBonus(bonuses, unit, "gate", level.powerBonusRate)
    }
  }

  addUnitBonus(bonuses, VIRTUAL_SINGER_UNIT, "gate", highestGateBonus)
}

function finalizePowerBonuses(bonuses: MutablePowerBonuses): PowerBonusResult {
  return {
    characters: [...bonuses.characters.values()]
      .map((bonus) => ({ ...bonus, total: bonus.areaItem + bonus.rank + bonus.fixture })),
    units: [...bonuses.units.values()].map((bonus) => ({ ...bonus, total: bonus.areaItem + bonus.gate })),
    attrs: [...bonuses.attrs.values()].map((bonus) => ({ ...bonus, total: bonus.areaItem })),
    allCharacterAreaItem: bonuses.allCharacterAreaItem,
    multiUnitAreaItem: bonuses.multiUnitAreaItem,
    unresolved: [...bonuses.unresolved].map(([target, rate]) => ({ target, rate })),
  }
}

/**
 * Ports `BuildPowerBonusDetailRequestFromSnapshot` including the MYSEKAI
 * contributions:
 * - per-character: area-item bonus (character-specific and unconditional rows)
 *   plus character-rank bonus plus fixture bonus (`totalBonusRate` × 0.1);
 *   total = areaItem + rank + fixture.
 * - per-unit: area-item bonus from rows targeting `targetUnit` plus the
 *   unit's gate bonus; piapro (without a support unit) uses the highest
 *   owned gate level, with zero for missing master rows; total = areaItem + gate.
 * - per-attribute: area-item bonus from rows targeting `targetCardAttr`;
 *   total = areaItem.
 * - multi-unit: reported separately without assuming any deck composition.
 * - unresolved: a target that is in none of the lists, by its raw name.
 */
export function buildPowerBonuses(input: BuildPowerBonusesInput): PowerBonusResult {
  const bonuses = createMutablePowerBonuses(input)
  applyAreaItemBonuses(input, bonuses)
  applyCharacterRankBonuses(input, bonuses)
  applyFixtureBonuses(input, bonuses)
  applyGateBonuses(input, bonuses)
  return finalizePowerBonuses(bonuses)
}

/** Formats a bonus percentage with one decimal, e.g. `12.5%`. */
export function formatPowerBonusPercent(value: number): string {
  return `${value.toFixed(1)}%`
}
