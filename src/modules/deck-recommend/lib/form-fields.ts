import { SEKAI_REGION_OPTIONS } from "@/lib/sekai-region"
import { SEKAI_UNITS } from "@/shared/sekai/rules/units"
import type { SekaiRegion } from "@/types"
import {
  DECK_RECOMMEND_SUPPORT_UNITS,
  DEFAULT_DECK_RECOMMEND_ALGORITHMS,
  type DeckRecommendAlgorithm,
  type DeckRecommendEventAttr,
  type DeckRecommendLiveType,
  type DeckRecommendMode,
  type DeckRecommendSimulatedEventType,
  type DeckRecommendSkillOrderStrategy,
  type DeckRecommendSkillReferenceStrategy,
  type DeckRecommendSupportUnitType,
  type DeckRecommendTarget,
  type DeckRecommendUnitType,
} from "./recommend-options"
import { createDefaultCardTrainingConfig, type CardTrainingConfig } from "./training-config"
import type { DeckRecommendSingleCardOverride } from "./user-data-preparation"
import type { DeckRecommendExecutionMode } from "./worker-pool-policy"

export const DECK_RECOMMEND_ALGORITHMS: DeckRecommendAlgorithm[] = ["xbb", "dfs_ga", "dfs", "ga", "rl"]
export const DECK_RECOMMEND_MODES: DeckRecommendMode[] = ["event", "challenge", "bonus", "mysekai", "max"]
export const DECK_RECOMMEND_LIVE_TYPES: DeckRecommendLiveType[] = ["solo", "multi", "auto"]
export const DECK_RECOMMEND_EXECUTION_MODES: DeckRecommendExecutionMode[] = ["sequential", "parallel"]
export const DECK_RECOMMEND_EVENT_ATTRS: DeckRecommendEventAttr[] = ["happy", "cute", "cool", "pure", "mysterious"]
/** The type is the engine's: a unit added to the site's list has to be in its enum too. */
export const DECK_RECOMMEND_UNITS: readonly DeckRecommendUnitType[] = SEKAI_UNITS
export const DECK_RECOMMEND_CUSTOM_SIMULATED_UNIT = "custom_bonus_characters" as const
export const DECK_RECOMMEND_EVENT_SIMULATION_MODES = ["marathon", "cheerful_carnival", "memory_event", "world_bloom"] as const
export const DECK_RECOMMEND_WORLD_BLOOM_TURNS = ["1", "2", "3"] as const
export const DECK_RECOMMEND_SKILL_REFERENCE_STRATEGIES: DeckRecommendSkillReferenceStrategy[] = ["average", "max", "min"]
export const DECK_RECOMMEND_SKILL_ORDER_STRATEGIES: DeckRecommendSkillOrderStrategy[] = ["average", "max", "min", "specific"]

export type DeckRecommendEventSimulationMode = DeckRecommendSimulatedEventType | "world_bloom" | "memory_event"
export type DeckRecommendAlgorithmSelectionMode = "auto" | "manual"
export type DeckRecommendSimulatedEventUnitValue = DeckRecommendUnitType | typeof DECK_RECOMMEND_CUSTOM_SIMULATED_UNIT
/** What a number field holds: its text, or the number the browser made of it. */
export type NumericInputValue = string | number

// --- Value validators shared by the form, its stored copies and the route query ---

export function isSekaiRegionValue(value: string): value is SekaiRegion {
  return SEKAI_REGION_OPTIONS.some((option) => option.value === value)
}

export function isDeckRecommendMode(value: string): value is DeckRecommendMode {
  return (DECK_RECOMMEND_MODES as readonly string[]).includes(value)
}

export function isDeckRecommendTarget(value: string): value is DeckRecommendTarget {
  return value === "score" || value === "power" || value === "skill" || value === "bonus"
}

export function isDeckRecommendLiveType(value: string): value is DeckRecommendLiveType {
  return (DECK_RECOMMEND_LIVE_TYPES as readonly string[]).includes(value)
}

export function isDeckRecommendExecutionMode(value: string): value is DeckRecommendExecutionMode {
  return (DECK_RECOMMEND_EXECUTION_MODES as readonly string[]).includes(value)
}

export function isDeckRecommendEventSimulationMode(value: string): value is DeckRecommendEventSimulationMode {
  return (DECK_RECOMMEND_EVENT_SIMULATION_MODES as readonly string[]).includes(value)
}

export function isDeckRecommendEventAttr(value: string): value is DeckRecommendEventAttr {
  return (DECK_RECOMMEND_EVENT_ATTRS as readonly string[]).includes(value)
}

export function isDeckRecommendUnit(value: string): value is DeckRecommendUnitType {
  return (DECK_RECOMMEND_UNITS as readonly string[]).includes(value)
}

export function isDeckRecommendSimulatedEventUnit(value: string): value is DeckRecommendSimulatedEventUnitValue {
  return value === DECK_RECOMMEND_CUSTOM_SIMULATED_UNIT || isDeckRecommendUnit(value)
}

export function isDeckRecommendSkillOrderStrategy(value: string): value is DeckRecommendSkillOrderStrategy {
  return (DECK_RECOMMEND_SKILL_ORDER_STRATEGIES as readonly string[]).includes(value)
}

export function isDeckRecommendSkillReferenceStrategy(value: string): value is DeckRecommendSkillReferenceStrategy {
  return (DECK_RECOMMEND_SKILL_REFERENCE_STRATEGIES as readonly string[]).includes(value)
}

function isAlgorithmSelectionMode(value: string): value is DeckRecommendAlgorithmSelectionMode {
  return value === "auto" || value === "manual"
}

// --- The fields ---

type DeckFormField<T> = {
  /** The value of an untouched form, made anew on every call. */
  initial: () => T
  /** The stored value; undefined when there is none or it makes no sense, and the form keeps its own. */
  parse: (stored: unknown) => T | undefined
  /** How the value is stored, where that is not the value itself. */
  store?: (value: T) => unknown
  /** The result on screen stays right when this changes. */
  keepsResult?: true
}

/**
 * The deck form: every field once, with its default and how it is read back.
 * The refs on the page, "clear", the saved config, the check whether a result
 * still belongs to the form and the event planner all go by this table. The
 * keys are the ones in the browser's storage: a renamed one loses what
 * players saved.
 */
const DECK_FORM_FIELDS = {
  selectedAccountKey: text(""),
  dataRegion: { ...choice<SekaiRegion>("jp", isSekaiRegionValue), keepsResult: true },
  recommendMode: choice<DeckRecommendMode>("event", isDeckRecommendMode),
  recommendTarget: choice<DeckRecommendTarget>("score", isDeckRecommendTarget),
  liveType: choice<DeckRecommendLiveType>("multi", isDeckRecommendLiveType),
  selectedAlgorithms: field(() => [...DEFAULT_DECK_RECOMMEND_ALGORITHMS], normalizePersistedAlgorithms),
  algorithmSelectionMode: { ...choice<DeckRecommendAlgorithmSelectionMode>("auto", isAlgorithmSelectionMode), keepsResult: true },
  executionMode: choice<DeckRecommendExecutionMode>("parallel", isDeckRecommendExecutionMode),
  selectedEventId: optionalText(null),
  selectedCharacterId: optionalText(null),
  selectedMusicId: optionalText("74"),
  selectedDifficulty: optionalText("expert"),
  bonusTargetsInput: text(""),
  customBonusCharacterIds: idList(),
  customBonusSupportUnits: field<Record<string, DeckRecommendSupportUnitType>>(() => ({}), parseSupportUnits),
  filterOtherUnit: flag(),
  eventSimulationEnabled: flag(),
  simulatedEventMode: choice<DeckRecommendEventSimulationMode>("marathon", isDeckRecommendEventSimulationMode),
  simulatedEventAttr: optionalChoice<DeckRecommendEventAttr>("cool", isDeckRecommendEventAttr),
  simulatedEventUnit: optionalChoice<DeckRecommendSimulatedEventUnitValue>("idol", isDeckRecommendSimulatedEventUnit),
  simulatedWorldBloomTurn: optionalText("1"),
  simulatedWorldBloomCharacterId: optionalText(null),
  multiLiveTeammatePowerInput: numberInput(""),
  multiLiveTeammateScoreUpInput: numberInput(""),
  multiLiveScoreUpLowerBoundInput: numberInput(""),
  boostInput: numberInput("0"),
  areaItemLevelInput: numberInput(""),
  areaItemLevelOverrideInputs: inputsById(),
  characterRankInput: numberInput(""),
  characterRankOverrideInputs: inputsById(),
  mysekaiGateLevelInput: numberInput(""),
  mysekaiGateLevelOverrideInputs: inputsById(),
  mysekaiFixtureBonusRateInput: numberInput(""),
  mysekaiFixtureBonusRateOverrideInputs: inputsById(),
  resultLimitInput: numberInput(""),
  engineTimeoutMsInput: numberInput(""),
  unitFilters: choiceList<DeckRecommendUnitType>(isDeckRecommendUnit),
  attrFilters: choiceList<DeckRecommendEventAttr>(isDeckRecommendEventAttr),
  characterFilters: idList(),
  fixedCardIds: idList(),
  useCurrentDeck: flag(),
  fixedCharacterIds: idList(),
  excludedCardIds: idList(),
  singleCardOverrides: field<DeckRecommendSingleCardOverride[]>(() => [], parseSingleCardOverrides),
  skillOrderStrategy: choice<DeckRecommendSkillOrderStrategy>("average", isDeckRecommendSkillOrderStrategy),
  skillReferenceStrategy: choice<DeckRecommendSkillReferenceStrategy>("average", isDeckRecommendSkillReferenceStrategy),
  specificSkillOrderInput: text(""),
  keepAfterTrainingState: flag(),
  supportMasterMax: flag(),
  supportSkillMax: flag(),
  trainingConfig: field<CardTrainingConfig[]>(createDefaultCardTrainingConfig, parseTrainingConfig),
}

export type DeckFormValues = {
  [Key in keyof typeof DECK_FORM_FIELDS]: ReturnType<(typeof DECK_FORM_FIELDS)[Key]["initial"]>
}

const DECK_FORM_ENTRIES = Object.entries(DECK_FORM_FIELDS) as [keyof DeckFormValues, DeckFormField<unknown>][]

export function createDefaultDeckForm(): DeckFormValues {
  return Object.fromEntries(DECK_FORM_ENTRIES.map(([key, { initial }]) => [key, initial()])) as DeckFormValues
}

/** The fields of a stored form that can be used; the others are left out. */
export function parseStoredDeckForm(stored: Record<string, unknown>): Partial<DeckFormValues> {
  return Object.fromEntries(DECK_FORM_ENTRIES
    .map(([key, { parse }]) => [key, parse(stored[key])])
    .filter(([, value]) => value !== undefined))
}

/** The form as it is stored; `parseStoredDeckForm` reads it back. */
export function storeDeckForm(values: DeckFormValues): Record<keyof DeckFormValues, unknown> {
  return Object.fromEntries(DECK_FORM_ENTRIES.map(([key, { store }]) =>
    [key, store ? store(values[key]) : values[key]])) as Record<keyof DeckFormValues, unknown>
}

/** Equal as long as a result computed with the form still belongs to it. */
export function createDeckFormSignature(values: DeckFormValues): string {
  const stored = storeDeckForm(values)
  return JSON.stringify(DECK_FORM_ENTRIES.filter(([, { keepsResult }]) => !keepsResult).map(([key]) => stored[key]))
}

// --- Kinds of fields ---

function field<T>(initial: () => T, parse: (stored: unknown) => T | undefined): DeckFormField<T> {
  return { initial, parse }
}

function text(initial: string): DeckFormField<string> {
  return field(() => initial, readString)
}

function optionalText(initial: string | null): DeckFormField<string | null> {
  return field(() => initial, readString)
}

/** Browsers hand over a number for a valid entry; it is stored as text all the same. */
function numberInput(initial: string): DeckFormField<NumericInputValue> {
  return { ...field<NumericInputValue>(() => initial, readString), store: String }
}

function flag(): DeckFormField<boolean> {
  return field(() => false, (stored) => typeof stored === "boolean" ? stored : undefined)
}

function choice<T extends string>(initial: T, isValid: (value: string) => value is T): DeckFormField<T> {
  return field(() => initial, (stored) => typeof stored === "string" && isValid(stored) ? stored : undefined)
}

function optionalChoice<T extends string>(initial: T, isValid: (value: string) => value is T): DeckFormField<T | null> {
  return choice(initial, isValid) as DeckFormField<T | null>
}

function choiceList<T extends string>(isValid: (value: string) => value is T): DeckFormField<T[]> {
  return field((): T[] => [], (stored) => Array.isArray(stored)
    ? [...new Set(stored.filter((item): item is T => typeof item === "string" && isValid(item)))]
    : undefined)
}

function idList(): DeckFormField<number[]> {
  return field((): number[] => [], (stored) => Array.isArray(stored)
    ? [...new Set(stored.map(Number).filter(isPositiveInteger))]
    : undefined)
}

/** One number field per card, character or gate, under its id. */
function inputsById(): DeckFormField<Record<string, string>> {
  return field(() => ({}), (stored) => isRecord(stored)
    ? Object.fromEntries(Object.entries(stored)
      .filter(([id, value]) => isPositiveInteger(Number(id)) && Number.isFinite(Number(value)))
      .map(([id, value]) => [String(Number(id)), String(value)]))
    : undefined)
}

// --- Reading stored values ---

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

function isPositiveInteger(value: number): boolean {
  return Number.isInteger(value) && value > 0
}

function readString(value: unknown): string | undefined {
  return typeof value === "string" ? value : undefined
}

export function normalizePersistedAlgorithms(value: unknown): DeckRecommendAlgorithm[] | undefined {
  return Array.isArray(value)
    ? DECK_RECOMMEND_ALGORITHMS.filter((algorithm) => value.includes(algorithm))
    : undefined
}

function parseSupportUnits(value: unknown): Record<string, DeckRecommendSupportUnitType> | undefined {
  if (!isRecord(value)) {
    return undefined
  }

  return Object.fromEntries(Object.entries(value)
    .filter((entry): entry is [string, DeckRecommendSupportUnitType] =>
      isPositiveInteger(Number(entry[0])) && (DECK_RECOMMEND_SUPPORT_UNITS as readonly unknown[]).includes(entry[1]))
    .map(([characterId, unit]) => [String(Number(characterId)), unit]))
}

function parseSingleCardOverrides(value: unknown): DeckRecommendSingleCardOverride[] | undefined {
  if (!Array.isArray(value)) {
    return undefined
  }

  return value
    .filter(isRecord)
    .map((item) => ({
      cardId: Number(item.cardId),
      disabled: item.disabled === true,
      level: parseNullableInteger(item.level, 1),
      skillLevel: parseNullableInteger(item.skillLevel, 1),
      masterRank: parseNullableInteger(item.masterRank, 0),
      episodeState: parseEpisodeState(item.episodeState),
      canvas: typeof item.canvas === "boolean" ? item.canvas : null,
    }))
    .filter((item) => isPositiveInteger(item.cardId))
}

function parseNullableInteger(value: unknown, min: number): number | null {
  if (value == null) {
    return null
  }

  const parsed = Number(value)
  return Number.isInteger(parsed) && parsed >= min ? parsed : null
}

function parseEpisodeState(value: unknown): DeckRecommendSingleCardOverride["episodeState"] {
  return value === "none" || value === "first" || value === "both" ? value : null
}

/** Always one row per rarity of this build, in its order. */
function parseTrainingConfig(value: unknown): CardTrainingConfig[] | undefined {
  if (!Array.isArray(value)) {
    return undefined
  }

  const storedRows = new Map(value.filter(isRecord).map((item) => [item.rarity, item]))
  return createDefaultCardTrainingConfig().map((defaultRow) => {
    const stored = storedRows.get(defaultRow.rarity)
    if (!stored) {
      return defaultRow
    }

    return {
      rarity: defaultRow.rarity,
      disabled: stored.disabled === true,
      maxLevel: stored.maxLevel === true,
      episodesRead: stored.episodesRead === true,
      maxMasterRank: stored.maxMasterRank === true,
      maxSkillLevel: stored.maxSkillLevel === true,
      mySekaiCanvas: stored.mySekaiCanvas !== false,
    }
  })
}
