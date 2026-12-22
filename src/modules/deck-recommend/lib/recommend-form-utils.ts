import type {
  DeckRecommendLiveType,
  DeckRecommendMode,
  DeckRecommendSkillReferenceStrategy,
  DeckRecommendTarget,
  DeckRecommendUnitType,
} from "./recommend-options"
import { isDeckRecommendLiveType, isDeckRecommendUnit, type NumericInputValue } from "./form-fields"

export const MYSEKAI_FIXTURE_BONUS_RATE_MAX = 100

export function parseOptionalNumberInput(
  value: NumericInputValue | null | undefined,
  options: { min?: number; max?: number; integer?: boolean } = {},
): { value: number | null; invalid: boolean } {
  const trimmed = value == null ? "" : String(value).trim()
  if (trimmed === "") {
    return { value: null, invalid: false }
  }

  const parsed = Number(trimmed)
  if (
    !Number.isFinite(parsed)
    || (options.integer === true && !Number.isInteger(parsed))
    || (options.min != null && parsed < options.min)
    || (options.max != null && parsed > options.max)
  ) {
    return { value: null, invalid: true }
  }

  return { value: parsed, invalid: false }
}

export function parseFixtureBonusRateInput(value: NumericInputValue | null | undefined): { value: number | null; invalid: boolean } {
  const trimmed = value == null ? "" : String(value).trim()
  if (trimmed === "") {
    return { value: null, invalid: false }
  }

  const parsed = Number(trimmed)
  return isValidFixtureBonusRate(parsed)
    ? { value: parsed, invalid: false }
    : { value: null, invalid: true }
}

export function isValidFixtureBonusRate(value: number): boolean {
  return Number.isInteger(value) && value >= 0 && value <= MYSEKAI_FIXTURE_BONUS_RATE_MAX && canBuildFixtureBonusRate(value)
}

function canBuildFixtureBonusRate(value: number): boolean {
  // 1 is available, so every integer total in the supported range can be expressed.
  return value >= 0
}

export function buildFixtureBonusRateValues(): number[] {
  return Array.from({ length: MYSEKAI_FIXTURE_BONUS_RATE_MAX + 1 }, (_, value) => value)
}

export function toggleSelectedValue<T extends string>(values: readonly T[], value: T, checked: boolean): T[] {
  if (checked) {
    return values.includes(value) ? [...values] : [...values, value]
  }
  return values.filter((item) => item !== value)
}

export function hasRequiredFiles(cachedFiles: readonly string[], requiredFiles: readonly string[]): boolean {
  return requiredFiles.every((fileName) => cachedFiles.includes(fileName))
}

/** The account a form starts with, and goes back to when it is cleared; "" without any. */
export function pickDefaultDeckAccountKey(accounts: readonly { key: string; isDefault: boolean }[]): string {
  return (accounts.find((account) => account.isDefault) ?? accounts[0])?.key ?? ""
}

export function mergeMasterFileNames(...groups: readonly (readonly string[])[]): string[] {
  return [...new Set(groups.flat())]
}

export function isAllowedRecommendTarget(target: DeckRecommendTarget, mode: DeckRecommendMode): boolean {
  return allowedRecommendTargets(mode).includes(target)
}

export function allowedRecommendTargets(mode: DeckRecommendMode): DeckRecommendTarget[] {
  switch (mode) {
    case "event":
      return ["score", "power", "skill", "bonus"]
    case "mysekai":
      return ["score", "power", "bonus"]
    case "challenge":
      return ["score", "power"]
    case "max":
      return ["score", "power", "skill"]
    case "bonus":
      return ["bonus"]
  }
}

export function defaultRecommendTarget(mode: DeckRecommendMode): DeckRecommendTarget {
  return mode === "bonus" ? "bonus" : "score"
}

export function isLiveTypeLockedMode(mode: DeckRecommendMode): boolean {
  return mode === "bonus" || mode === "challenge"
}

/** The skill strategy the form sets for a mode, target and live type; the player can change it afterwards. */
export function defaultSkillStrategyForForm(
  mode: DeckRecommendMode,
  target: DeckRecommendTarget,
  liveType: DeckRecommendLiveType,
): DeckRecommendSkillReferenceStrategy {
  return (mode === "challenge" && liveType !== "auto") || target === "skill" ? "max" : "average"
}

export function normalizeLegacyRecommendModeTarget(
  mode: string | null,
): { mode: DeckRecommendMode; target: DeckRecommendTarget } | null {
  if (mode === "max-power") {
    return { mode: "max", target: "power" }
  }
  if (mode === "max-skill") {
    return { mode: "max", target: "skill" }
  }
  return null
}

export function normalizeDeckRecommendLiveType(value: string | null): DeckRecommendLiveType | null {
  if (!value) {
    return null
  }

  return value === "cheerful"
    ? "multi"
    : isDeckRecommendLiveType(value)
      ? value
      : null
}

export function normalizeDeckRecommendUnit(value: string | null | undefined): DeckRecommendUnitType | null {
  return value && isDeckRecommendUnit(value) ? value : null
}

export function parseWorldBloomTurn(value: string | null): number | null {
  const parsed = typeof value === "string" ? Number(value) : null
  if (parsed == null || !Number.isInteger(parsed) || parsed < 1 || parsed > 3) {
    return null
  }

  return parsed
}
