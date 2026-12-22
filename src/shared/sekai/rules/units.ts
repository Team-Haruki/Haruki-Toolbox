/**
 * This folder is the one place for the game's closed lists: units,
 * attributes, rarities, characters, area item targets and gates. The rules
 * take plain values and raw master rows, so pages, workers and the catalog
 * indexes can all use them; they import none of those.
 *
 * A member the game adds goes into the list here. A table with an entry per
 * member is typed `Record<SekaiUnit, …>`, so the compiler names the ones to
 * extend. Until then the site shows the member under its raw name or reports
 * it, it never drops it quietly (`rules.test.ts`).
 */

/** In the order the pages show them. */
export const SEKAI_UNITS = [
  "light_sound",
  "idol",
  "street",
  "theme_park",
  "school_refusal",
  "piapro",
] as const

export type SekaiUnit = (typeof SEKAI_UNITS)[number]

/** The Virtual Singers' own unit. */
export const VIRTUAL_SINGER_UNIT = "piapro" satisfies SekaiUnit

/** The units' colours (`unitProfiles.colorCode`), except the Virtual Singers' white, which would not show. */
const UNIT_COLORS: Record<SekaiUnit, string> = {
  light_sound: "#4455DD",
  idol: "#88DD44",
  street: "#EE1166",
  theme_park: "#FF9900",
  school_refusal: "#884499",
  piapro: "#33CCBB",
}

/** Long unit names some master rows and the bot's data use. */
const UNIT_ALIASES: Readonly<Record<string, SekaiUnit>> = {
  light_sound_club: "light_sound",
  more_more_jump: "idol",
  vivid_bad_squad: "street",
  wonderlands_x_showtime: "theme_park",
  "25_ji_night_cord_de": "school_refusal",
}

export function isSekaiUnit(value: unknown): value is SekaiUnit {
  return typeof value === "string" && (SEKAI_UNITS as readonly string[]).includes(value)
}

/** The unit, or null for none and for one this build does not know. */
export function readSekaiUnit(value: unknown): SekaiUnit | null {
  const unit = normalizeUnitName(value)
  return isSekaiUnit(unit) ? unit : null
}

/** The unit's key as the code writes it; "" for no unit (`any`, `none`, absent). Unknown units pass through. */
export function normalizeUnitName(value: unknown): string {
  const unit = typeof value === "string" ? value.trim().toLowerCase() : ""
  if (unit === "any" || unit === "none") {
    return ""
  }
  return Object.hasOwn(UNIT_ALIASES, unit) ? UNIT_ALIASES[unit] : unit
}

/**
 * The units a card counts for: its character's, and on a Virtual Singer's
 * card the unit it supports as well. The deck engine reads a card the same
 * way, so every unit filter goes through here. The unit a card is drawn or
 * tallied under, where it may appear only once, is the character's.
 */
export function resolveCardUnits(characterUnit: unknown, supportUnit: unknown): string[] {
  const units = new Set([normalizeUnitName(characterUnit), normalizeUnitName(supportUnit)])
  units.delete("")
  return [...units]
}

/**
 * Sorts units the pages' way: the known ones first, then what the game added.
 * Usable as a `sort` comparator.
 */
export function compareUnits(left: string, right: string): number {
  return unitRank(left) - unitRank(right) || left.localeCompare(right, "en")
}

function unitRank(unit: string): number {
  const index = (SEKAI_UNITS as readonly string[]).indexOf(unit)
  return index >= 0 ? index : SEKAI_UNITS.length
}

/** The unit's colour, or null for a unit this build does not know. */
export function resolveUnitColor(unit: string | null | undefined): string | null {
  return isSekaiUnit(unit) ? UNIT_COLORS[unit] : null
}
