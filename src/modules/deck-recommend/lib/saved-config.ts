import { SEKAI_REGION_OPTIONS } from "@/lib/sekai-region"
import { DECK_RECOMMEND_SAVED_CONFIG_STORAGE_KEY } from "@/lib/storage-keys"
import { SEKAI_UNITS } from "@/shared/sekai/rules/units"
import type { SekaiRegion } from "@/types"
import type { DeckRecommendExecutionMode } from "./worker-pool-policy"
import {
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

const DECK_RECOMMEND_PREFERENCES_STORAGE_KEY = "haruki:deck-recommend:preferences"
// v4 / saved-config v2: the XBB exact search became the only default. An
// algorithm selection stored before that was made without XBB on offer, so it
// is dropped once and the user starts from the new default.
const DECK_RECOMMEND_PREFERENCES_VERSION = 4
const DECK_RECOMMEND_SAVED_CONFIG_VERSION = 2

/** The saved-config envelopes every reader takes: v1 and v2 differ only in the algorithm selection. */
export function isReadableDeckRecommendSavedConfigVersion(version: unknown): boolean {
  return version === 1 || version === DECK_RECOMMEND_SAVED_CONFIG_VERSION
}

export const DECK_RECOMMEND_ALGORITHMS: DeckRecommendAlgorithm[] = ["xbb", "dfs_ga", "dfs", "ga", "rl"]
export const DECK_RECOMMEND_MODES: DeckRecommendMode[] = ["event", "challenge", "bonus", "mysekai", "max"]
export const DECK_RECOMMEND_LIVE_TYPES: DeckRecommendLiveType[] = ["solo", "multi", "auto"]
export const DECK_RECOMMEND_EXECUTION_MODES: DeckRecommendExecutionMode[] = ["sequential", "parallel"]
export const DECK_RECOMMEND_EVENT_ATTRS: DeckRecommendEventAttr[] = ["happy", "cute", "cool", "pure", "mysterious"]
/** The type is the engine's: a unit added to the site's list has to be in its enum too. */
export const DECK_RECOMMEND_UNITS: readonly DeckRecommendUnitType[] = SEKAI_UNITS
export const DECK_RECOMMEND_CUSTOM_SIMULATED_UNIT = "custom_bonus_characters" as const
const DECK_RECOMMEND_EVENT_SIMULATION_MODES = ["marathon", "cheerful_carnival", "world_bloom", "memory_event"] as const
const DECK_RECOMMEND_SKILL_REFERENCE_STRATEGIES: DeckRecommendSkillReferenceStrategy[] = ["average", "max", "min"]
const DECK_RECOMMEND_SKILL_ORDER_STRATEGIES: DeckRecommendSkillOrderStrategy[] = ["average", "max", "min", "specific"]

export type DeckRecommendEventSimulationMode = DeckRecommendSimulatedEventType | "world_bloom" | "memory_event"
export type DeckRecommendAlgorithmSelectionMode = "auto" | "manual"
export type DeckRecommendSimulatedEventUnitValue = DeckRecommendUnitType | typeof DECK_RECOMMEND_CUSTOM_SIMULATED_UNIT

export type DeckRecommendSavedConfig = {
  selectedAccountKey?: string
  dataRegion?: SekaiRegion
  recommendMode?: DeckRecommendMode
  recommendTarget?: DeckRecommendTarget
  liveType?: DeckRecommendLiveType
  selectedAlgorithms?: DeckRecommendAlgorithm[]
  algorithmSelectionMode?: DeckRecommendAlgorithmSelectionMode
  executionMode?: DeckRecommendExecutionMode
  selectedEventId?: string | null
  selectedCharacterId?: string | null
  selectedMusicId?: string | null
  selectedDifficulty?: string | null
  bonusTargetsInput?: string
  customBonusCharacterIds?: number[]
  customBonusSupportUnits?: Record<string, DeckRecommendSupportUnitType>
  filterOtherUnit?: boolean
  eventSimulationEnabled?: boolean
  simulatedEventMode?: DeckRecommendEventSimulationMode
  simulatedEventAttr?: DeckRecommendEventAttr | null
  simulatedEventUnit?: DeckRecommendSimulatedEventUnitValue | null
  simulatedWorldBloomTurn?: string | null
  simulatedWorldBloomCharacterId?: string | null
  multiLiveTeammatePowerInput?: string
  multiLiveTeammateScoreUpInput?: string
  multiLiveScoreUpLowerBoundInput?: string
  boostInput?: string
  areaItemLevelInput?: string
  areaItemLevelOverrideInputs?: Record<string, string>
  characterRankInput?: string
  characterRankOverrideInputs?: Record<string, string>
  mysekaiGateLevelInput?: string
  mysekaiGateLevelOverrideInputs?: Record<string, string>
  mysekaiFixtureBonusRateInput?: string
  mysekaiFixtureBonusRateOverrideInputs?: Record<string, string>
  resultLimitInput?: string
  engineTimeoutMsInput?: string
  unitFilters?: DeckRecommendUnitType[]
  attrFilters?: DeckRecommendEventAttr[]
  characterFilters?: number[]
  fixedCardIds?: number[]
  useCurrentDeck?: boolean
  fixedCharacterIds?: number[]
  excludedCardIds?: number[]
  singleCardOverrides?: DeckRecommendSingleCardOverride[]
  skillOrderStrategy?: DeckRecommendSkillOrderStrategy
  skillReferenceStrategy?: DeckRecommendSkillReferenceStrategy
  specificSkillOrderInput?: string
  keepAfterTrainingState?: boolean
  supportMasterMax?: boolean
  supportSkillMax?: boolean
  trainingConfig?: CardTrainingConfig[]
}

export type DeckRecommendPreferences = {
  algorithms?: DeckRecommendAlgorithm[]
  algorithmsAuto?: boolean
  executionMode?: DeckRecommendExecutionMode
}

// --- Value validators shared by persistence and route hydration ---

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

// --- Preferences (algorithms/execution mode) ---

export function resolveInitialAlgorithmSelectionIsManual(
  savedConfig: DeckRecommendSavedConfig,
  preferences: DeckRecommendPreferences,
): boolean {
  if (savedConfig.algorithmSelectionMode) {
    return savedConfig.algorithmSelectionMode === "manual"
  }

  return savedConfig.selectedAlgorithms != null || preferences.algorithms != null
}

/** Reads the stored preferences object; exported for its migration tests. */
export function resolveStoredDeckRecommendPreferences(parsed: Record<string, unknown>): DeckRecommendPreferences {
  const version = typeof parsed.version === "number" ? parsed.version : 1
  const executionMode = typeof parsed.executionMode === "string" && isDeckRecommendExecutionMode(parsed.executionMode)
    ? parsed.executionMode
    : undefined

  if (version < DECK_RECOMMEND_PREFERENCES_VERSION) {
    // Before v3 the execution mode was only kept alongside a customized
    // selection, and that selection is gone now.
    return { executionMode: version >= 3 ? executionMode : undefined }
  }

  const algorithms = parsed.algorithmsAuto === true ? undefined : normalizePersistedAlgorithms(parsed.algorithms)
  return {
    // An empty list cannot run; fall back to the default.
    algorithms: algorithms && algorithms.length > 0 ? algorithms : undefined,
    executionMode,
  }
}

export function readDeckRecommendPreferences(): DeckRecommendPreferences {
  if (typeof window === "undefined") {
    return {}
  }

  try {
    const raw = window.localStorage.getItem(DECK_RECOMMEND_PREFERENCES_STORAGE_KEY)
    if (!raw) {
      return {}
    }

    const parsed: unknown = JSON.parse(raw)
    return isRecord(parsed) ? resolveStoredDeckRecommendPreferences(parsed) : {}
  } catch {
    return {}
  }
}

export function writeDeckRecommendPreferences(preferences: Required<DeckRecommendPreferences>) {
  if (typeof window === "undefined") {
    return
  }

  try {
    window.localStorage.setItem(DECK_RECOMMEND_PREFERENCES_STORAGE_KEY, JSON.stringify({
      ...preferences,
      version: DECK_RECOMMEND_PREFERENCES_VERSION,
    }))
  } catch {
  }
}

// --- Saved config ---

export function readDeckRecommendSavedConfig(): DeckRecommendSavedConfig {
  if (typeof window === "undefined") {
    return {}
  }

  try {
    const raw = window.localStorage.getItem(DECK_RECOMMEND_SAVED_CONFIG_STORAGE_KEY)
    if (!raw) {
      return {}
    }

    return resolveStoredDeckRecommendSavedConfig(JSON.parse(raw))
  } catch {
    return {}
  }
}

/** Reads the stored `{ version, config }` envelope; exported for its migration tests. */
export function resolveStoredDeckRecommendSavedConfig(parsed: unknown): DeckRecommendSavedConfig {
  if (!isRecord(parsed) || !isRecord(parsed.config)) {
    return {}
  }
  if (!isReadableDeckRecommendSavedConfigVersion(parsed.version)) {
    return {}
  }

  const config = normalizeDeckRecommendSavedConfig(parsed.config)
  if (parsed.version === 1) {
    delete config.selectedAlgorithms
    delete config.algorithmSelectionMode
  }
  return config
}

export function writeDeckRecommendSavedConfig(config: DeckRecommendSavedConfig) {
  if (typeof window === "undefined") {
    return
  }

  window.localStorage.setItem(DECK_RECOMMEND_SAVED_CONFIG_STORAGE_KEY, JSON.stringify({
    version: DECK_RECOMMEND_SAVED_CONFIG_VERSION,
    config,
  }))
}

export function removeDeckRecommendSavedConfig() {
  if (typeof window === "undefined") {
    return
  }

  try {
    window.localStorage.removeItem(DECK_RECOMMEND_SAVED_CONFIG_STORAGE_KEY)
  } catch {
  }
}

function normalizeDeckRecommendSelectionFields(
  config: DeckRecommendSavedConfig,
  value: Record<string, unknown>,
): void {
  const selectedAccount = optionalString(value.selectedAccountKey)
  if (selectedAccount != null) {
    config.selectedAccountKey = selectedAccount
  }
  const region = optionalString(value.dataRegion)
  if (region && isSekaiRegionValue(region)) {
    config.dataRegion = region
  }
  const mode = optionalString(value.recommendMode)
  if (mode && isDeckRecommendMode(mode)) {
    config.recommendMode = mode
  }
  const target = optionalString(value.recommendTarget)
  if (target && isDeckRecommendTarget(target)) {
    config.recommendTarget = target
  }
  const live = optionalString(value.liveType)
  if (live && isDeckRecommendLiveType(live)) {
    config.liveType = live
  }
  const algorithmSelectionMode = optionalString(value.algorithmSelectionMode)
  if (algorithmSelectionMode === "auto" || algorithmSelectionMode === "manual") {
    config.algorithmSelectionMode = algorithmSelectionMode
  }
  const execution = optionalString(value.executionMode)
  if (execution && isDeckRecommendExecutionMode(execution)) {
    config.executionMode = execution
  }
}

function normalizeDeckRecommendSimulationFields(
  config: DeckRecommendSavedConfig,
  value: Record<string, unknown>,
): void {
  const simulationMode = optionalString(value.simulatedEventMode)
  if (simulationMode && isDeckRecommendEventSimulationMode(simulationMode)) {
    config.simulatedEventMode = simulationMode
  }
  const simulationAttr = optionalNullableString(value.simulatedEventAttr)
  if (simulationAttr == null || isDeckRecommendEventAttr(simulationAttr)) {
    config.simulatedEventAttr = simulationAttr
  }
  const simulationUnit = optionalNullableString(value.simulatedEventUnit)
  if (simulationUnit == null || isDeckRecommendSimulatedEventUnit(simulationUnit)) {
    config.simulatedEventUnit = simulationUnit
  }
}

function normalizeDeckRecommendSkillFields(
  config: DeckRecommendSavedConfig,
  value: Record<string, unknown>,
): void {
  const skillOrder = optionalString(value.skillOrderStrategy)
  if (skillOrder && isDeckRecommendSkillOrderStrategy(skillOrder)) {
    config.skillOrderStrategy = skillOrder
  }
  const skillReference = optionalString(value.skillReferenceStrategy)
  if (skillReference && isDeckRecommendSkillReferenceStrategy(skillReference)) {
    config.skillReferenceStrategy = skillReference
  }
}

export function normalizeDeckRecommendSavedConfig(value: Record<string, unknown>): DeckRecommendSavedConfig {
  const config: DeckRecommendSavedConfig = {}
  normalizeDeckRecommendSelectionFields(config, value)
  config.selectedAlgorithms = normalizePersistedAlgorithms(value.selectedAlgorithms)
  config.selectedEventId = optionalNullableString(value.selectedEventId)
  config.selectedCharacterId = optionalNullableString(value.selectedCharacterId)
  config.selectedMusicId = optionalNullableString(value.selectedMusicId)
  config.selectedDifficulty = optionalNullableString(value.selectedDifficulty)
  config.bonusTargetsInput = optionalString(value.bonusTargetsInput)
  config.customBonusCharacterIds = normalizePositiveIntegerArray(value.customBonusCharacterIds)
  config.customBonusSupportUnits = normalizeSupportUnitRecord(value.customBonusSupportUnits)
  config.filterOtherUnit = optionalBoolean(value.filterOtherUnit)
  config.eventSimulationEnabled = optionalBoolean(value.eventSimulationEnabled)
  normalizeDeckRecommendSimulationFields(config, value)
  config.simulatedWorldBloomTurn = optionalNullableString(value.simulatedWorldBloomTurn)
  config.simulatedWorldBloomCharacterId = optionalNullableString(value.simulatedWorldBloomCharacterId)
  config.multiLiveTeammatePowerInput = optionalString(value.multiLiveTeammatePowerInput)
  config.multiLiveTeammateScoreUpInput = optionalString(value.multiLiveTeammateScoreUpInput)
  config.multiLiveScoreUpLowerBoundInput = optionalString(value.multiLiveScoreUpLowerBoundInput)
  config.boostInput = optionalString(value.boostInput)
  config.areaItemLevelInput = optionalString(value.areaItemLevelInput)
  config.areaItemLevelOverrideInputs = normalizeNumericStringRecord(value.areaItemLevelOverrideInputs)
  config.characterRankInput = optionalString(value.characterRankInput)
  config.characterRankOverrideInputs = normalizeNumericStringRecord(value.characterRankOverrideInputs)
  config.mysekaiGateLevelInput = optionalString(value.mysekaiGateLevelInput)
  config.mysekaiGateLevelOverrideInputs = normalizeNumericStringRecord(value.mysekaiGateLevelOverrideInputs)
  config.mysekaiFixtureBonusRateInput = optionalString(value.mysekaiFixtureBonusRateInput)
  config.mysekaiFixtureBonusRateOverrideInputs = normalizeNumericStringRecord(value.mysekaiFixtureBonusRateOverrideInputs)
  config.resultLimitInput = optionalString(value.resultLimitInput)
  config.engineTimeoutMsInput = optionalString(value.engineTimeoutMsInput)
  config.unitFilters = normalizeStringArray(value.unitFilters, isDeckRecommendUnit)
  config.attrFilters = normalizeStringArray(value.attrFilters, isDeckRecommendEventAttr)
  config.characterFilters = normalizePositiveIntegerArray(value.characterFilters)
  config.fixedCardIds = normalizePositiveIntegerArray(value.fixedCardIds)
  config.useCurrentDeck = optionalBoolean(value.useCurrentDeck)
  config.fixedCharacterIds = normalizePositiveIntegerArray(value.fixedCharacterIds)
  config.excludedCardIds = normalizePositiveIntegerArray(value.excludedCardIds)
  config.singleCardOverrides = normalizeSingleCardOverrides(value.singleCardOverrides)
  normalizeDeckRecommendSkillFields(config, value)
  config.specificSkillOrderInput = optionalString(value.specificSkillOrderInput)
  config.keepAfterTrainingState = optionalBoolean(value.keepAfterTrainingState)
  config.supportMasterMax = optionalBoolean(value.supportMasterMax)
  config.supportSkillMax = optionalBoolean(value.supportSkillMax)
  config.trainingConfig = normalizeTrainingConfig(value.trainingConfig)

  return config
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

function optionalString(value: unknown): string | undefined {
  return typeof value === "string" ? value : undefined
}

function optionalNullableString(value: unknown): string | null | undefined {
  return value == null ? null : optionalString(value)
}

function optionalBoolean(value: unknown): boolean | undefined {
  return typeof value === "boolean" ? value : undefined
}

function normalizeStringArray<T extends string>(value: unknown, isValid: (item: string) => item is T): T[] | undefined {
  if (!Array.isArray(value)) {
    return undefined
  }

  return [...new Set(value.filter((item): item is T => typeof item === "string" && isValid(item)))]
}

function normalizePositiveIntegerArray(value: unknown): number[] | undefined {
  if (!Array.isArray(value)) {
    return undefined
  }

  return [...new Set(value
    .map((item) => Number(item))
    .filter((item) => Number.isInteger(item) && item > 0))]
}

function normalizeNumericStringRecord(value: unknown): Record<string, string> | undefined {
  if (!isRecord(value)) {
    return undefined
  }

  const record: Record<string, string> = {}
  for (const [key, rawValue] of Object.entries(value)) {
    const id = Number(key)
    const itemValue = Number(rawValue)
    if (Number.isInteger(id) && id > 0 && Number.isFinite(itemValue)) {
      record[String(id)] = String(rawValue)
    }
  }

  return record
}

function normalizeSupportUnitRecord(value: unknown): Record<string, DeckRecommendSupportUnitType> | undefined {
  if (!isRecord(value)) {
    return undefined
  }

  const record: Record<string, DeckRecommendSupportUnitType> = {}
  for (const [key, rawValue] of Object.entries(value)) {
    const characterId = Number(key)
    if (
      Number.isInteger(characterId)
      && characterId > 0
      && typeof rawValue === "string"
      && DECK_RECOMMEND_UNITS.includes(rawValue as DeckRecommendUnitType)
      && rawValue !== "piapro"
    ) {
      record[String(characterId)] = rawValue as DeckRecommendSupportUnitType
    }
  }

  return record
}

function normalizeSingleCardOverrides(value: unknown): DeckRecommendSingleCardOverride[] | undefined {
  if (!Array.isArray(value)) {
    return undefined
  }

  return value
    .filter(isRecord)
    .map((item) => ({
      cardId: Number(item.cardId),
      disabled: item.disabled === true,
      level: normalizeNullableInteger(item.level, 1),
      skillLevel: normalizeNullableInteger(item.skillLevel, 1),
      masterRank: normalizeNullableInteger(item.masterRank, 0),
      episodeState: normalizeSingleCardEpisodeState(item.episodeState),
      canvas: typeof item.canvas === "boolean" ? item.canvas : null,
    }))
    .filter((item) => Number.isInteger(item.cardId) && item.cardId > 0)
}

function normalizeTrainingConfig(value: unknown): CardTrainingConfig[] | undefined {
  if (!Array.isArray(value)) {
    return undefined
  }

  const defaults = createDefaultCardTrainingConfig()
  const inputMap = new Map(
    value
      .filter(isRecord)
      .map((item) => [item.rarity, item]),
  )

  return defaults.map((defaultItem) => {
    const input = inputMap.get(defaultItem.rarity)
    if (!input) {
      return defaultItem
    }

    return {
      rarity: defaultItem.rarity,
      disabled: input.disabled === true,
      maxLevel: input.maxLevel === true,
      episodesRead: input.episodesRead === true,
      maxMasterRank: input.maxMasterRank === true,
      maxSkillLevel: input.maxSkillLevel === true,
      mySekaiCanvas: input.mySekaiCanvas !== false,
    }
  })
}

function normalizeNullableInteger(value: unknown, min: number): number | null {
  if (value == null) {
    return null
  }

  const parsed = Number(value)
  return Number.isInteger(parsed) && parsed >= min ? parsed : null
}

function normalizeSingleCardEpisodeState(value: unknown): DeckRecommendSingleCardOverride["episodeState"] {
  return value === "none" || value === "first" || value === "both" ? value : null
}

export function normalizePersistedAlgorithms(value: unknown): DeckRecommendAlgorithm[] | undefined {
  if (!Array.isArray(value)) {
    return undefined
  }

  return DECK_RECOMMEND_ALGORITHMS.filter((algorithm) => value.includes(algorithm))
}
