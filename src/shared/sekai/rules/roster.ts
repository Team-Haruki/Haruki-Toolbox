import { SEKAI_UNITS, VIRTUAL_SINGER_UNIT, type SekaiUnit } from "./units"

/**
 * The characters this build was written for: ids 1 to 26, the last six of
 * them the Virtual Singers. The bundled deck engine stops at the same id. A
 * page that has the server's `gameCharacters` at hand asks that table
 * instead, so a new character shows up there on its own.
 */
const KNOWN_CHARACTER_COUNT = 26
const FIRST_VIRTUAL_SINGER_ID = 21

const KNOWN_CHARACTER_IDS: readonly number[] = Array.from({ length: KNOWN_CHARACTER_COUNT }, (_, index) => index + 1)

export const KNOWN_VIRTUAL_SINGER_IDS: ReadonlySet<number> = new Set(
  KNOWN_CHARACTER_IDS.filter((id) => id >= FIRST_VIRTUAL_SINGER_ID),
)

export function isKnownCharacterId(value: number): boolean {
  return Number.isInteger(value) && value >= 1 && value <= KNOWN_CHARACTER_COUNT
}

/** The unit of a known character, four to each in the units' order; null for others. The master data names it, too. */
export function knownCharacterUnit(id: number): SekaiUnit | null {
  if (!isKnownCharacterId(id)) {
    return null
  }
  return id >= FIRST_VIRTUAL_SINGER_ID ? VIRTUAL_SINGER_UNIT : SEKAI_UNITS[Math.floor((id - 1) / 4)]
}

/**
 * The ids a per-character page lists, in order: the characters of the
 * server's master data, or the known ones while that is not loaded.
 */
export function listRosterIds(characterIds: Iterable<number>): number[] {
  const ids = [...characterIds].sort((a, b) => a - b)
  return ids.length > 0 ? ids : [...KNOWN_CHARACTER_IDS]
}

/** The Virtual Singers among the characters of the server's master data; the known ones while that is not loaded. */
export function collectVirtualSingerIds(characters: Iterable<{ id: number; unit: string | null }>): ReadonlySet<number> {
  const roster = [...characters]
  return roster.length > 0
    ? new Set(roster.filter((character) => character.unit === VIRTUAL_SINGER_UNIT).map((character) => character.id))
    : KNOWN_VIRTUAL_SINGER_IDS
}
