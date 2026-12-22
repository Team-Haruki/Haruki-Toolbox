import type { DeckFormValues } from "./form-fields"
import { readOverrideInputs } from "./override-inputs"
import { parseFixtureBonusRateInput, parseOptionalNumberInput } from "./recommend-form-utils"
import {
  MULTI_LIVE_TEAMMATE_POWER_MAX,
  MULTI_LIVE_TEAMMATE_SCORE_UP_MAX,
  normalizeMultiLiveTeammateValue,
  parseDeckSkillOrderInput,
  resolveWasmLiveType,
  type DeckRecommendEventAttr,
  type DeckRecommendLiveType,
  type DeckRecommendMode,
  type DeckRecommendSkillOrderStrategy,
  type DeckRecommendSkillReferenceStrategy,
  type DeckRecommendUnitType,
} from "./recommend-options"
import type { CardTrainingConfig } from "./training-config"
import type {
  DeckRecommendAreaItemLevelOverride,
  DeckRecommendCharacterRankOverride,
  DeckRecommendMysekaiFixtureBonusRateOverride,
  DeckRecommendMysekaiGateLevelOverride,
  DeckRecommendSingleCardOverride,
} from "./user-data-preparation"

/**
 * What a run takes from the form apart from the question itself (mode, event,
 * song, algorithms): the cards that may be used and the state the account is
 * assumed in. The deck page and the event planner both build it here, so one
 * saved form means the same on both.
 */
export type DeckRunSettings = {
  multiLiveTeammatePower: number | null
  multiLiveTeammateScoreUp: number | null
  multiLiveScoreUpLowerBound: number | null
  areaItemLevel: number | null
  areaItemLevelOverrides: readonly DeckRecommendAreaItemLevelOverride[]
  characterRank: number | null
  characterRankOverrides: readonly DeckRecommendCharacterRankOverride[]
  mysekaiGateLevel: number | null
  mysekaiGateLevelOverrides: readonly DeckRecommendMysekaiGateLevelOverride[]
  mysekaiFixtureBonusRate: number | null
  mysekaiFixtureBonusRateOverrides: readonly DeckRecommendMysekaiFixtureBonusRateOverride[]
  unitFilters: readonly DeckRecommendUnitType[]
  attrFilters: readonly DeckRecommendEventAttr[]
  characterFilters: readonly number[]
  fixedCards: readonly number[]
  useCurrentDeck: boolean
  fixedCharacters: readonly number[]
  excludedCards: readonly number[]
  singleCardOverrides: readonly DeckRecommendSingleCardOverride[]
  skillOrderStrategy: DeckRecommendSkillOrderStrategy
  skillReferenceStrategy: DeckRecommendSkillReferenceStrategy
  specificSkillOrder: readonly number[]
  keepAfterTrainingState: boolean
  supportMasterMax: boolean
  supportSkillMax: boolean
  trainingConfig: CardTrainingConfig[]
}

/** The highest levels of the region; one that is not known yet restricts nothing. */
export type DeckLevelLimits = {
  areaItemLevel?: number
  characterRank?: number
  mysekaiGateLevel?: number
}

/** The number fields of the form, each with its value (null when left blank) or as invalid. */
export function parseDeckNumberInputs(values: DeckFormValues, limits: DeckLevelLimits = {}) {
  return {
    multiLiveTeammatePower: parseOptionalNumberInput(values.multiLiveTeammatePowerInput, { min: 0, max: MULTI_LIVE_TEAMMATE_POWER_MAX }),
    multiLiveTeammateScoreUp: parseOptionalNumberInput(values.multiLiveTeammateScoreUpInput, { min: 0, max: MULTI_LIVE_TEAMMATE_SCORE_UP_MAX }),
    multiLiveScoreUpLowerBound: parseOptionalNumberInput(values.multiLiveScoreUpLowerBoundInput, { min: 0 }),
    boost: parseOptionalNumberInput(values.boostInput, { min: 0, max: 10, integer: true }),
    areaItemLevel: parseOptionalNumberInput(values.areaItemLevelInput, { min: 1, max: limits.areaItemLevel, integer: true }),
    characterRank: parseOptionalNumberInput(values.characterRankInput, { min: 1, max: limits.characterRank, integer: true }),
    mysekaiGateLevel: parseOptionalNumberInput(values.mysekaiGateLevelInput, { min: 1, max: limits.mysekaiGateLevel, integer: true }),
    mysekaiFixtureBonusRate: parseFixtureBonusRateInput(values.mysekaiFixtureBonusRateInput),
    resultLimit: parseOptionalNumberInput(values.resultLimitInput, { min: 1, max: 50, integer: true }),
    engineTimeoutMs: parseOptionalNumberInput(values.engineTimeoutMsInput, { min: 1_000, max: 300_000, integer: true }),
  }
}

export function deckRunHasTeammates(mode: DeckRecommendMode, liveType: DeckRecommendLiveType): boolean {
  return resolveWasmLiveType(mode, liveType) === "multi"
}

/** Reading the current team needs the account's live profile, which is never shared with another user. */
export function deckRunUsesCurrentDeck(
  values: Pick<DeckFormValues, "useCurrentDeck">,
  run: { mode: DeckRecommendMode; ownAccount: boolean },
): boolean {
  return values.useCurrentDeck && run.mode !== "challenge" && run.ownAccount
}

export function resolveDeckRunSettings(
  values: DeckFormValues,
  run: {
    mode: DeckRecommendMode
    liveType: DeckRecommendLiveType
    /** False for an account that somebody else shares. */
    ownAccount: boolean
    limits?: DeckLevelLimits
  },
): DeckRunSettings {
  const numbers = parseDeckNumberInputs(values, run.limits)
  const hasTeammates = deckRunHasTeammates(run.mode, run.liveType)
  const useCurrentDeck = deckRunUsesCurrentDeck(values, run)

  return {
    multiLiveTeammatePower: hasTeammates
      ? normalizeMultiLiveTeammateValue(numbers.multiLiveTeammatePower.value, MULTI_LIVE_TEAMMATE_POWER_MAX)
      : null,
    multiLiveTeammateScoreUp: hasTeammates
      ? normalizeMultiLiveTeammateValue(numbers.multiLiveTeammateScoreUp.value, MULTI_LIVE_TEAMMATE_SCORE_UP_MAX)
      : null,
    multiLiveScoreUpLowerBound: hasTeammates ? numbers.multiLiveScoreUpLowerBound.value : null,
    areaItemLevel: numbers.areaItemLevel.value,
    areaItemLevelOverrides: readOverrideInputs(values.areaItemLevelOverrideInputs)
      .map(({ id, value }) => ({ areaItemId: id, level: value })),
    characterRank: numbers.characterRank.value,
    characterRankOverrides: readOverrideInputs(values.characterRankOverrideInputs)
      .map(({ id, value }) => ({ characterId: id, rank: value })),
    mysekaiGateLevel: numbers.mysekaiGateLevel.value,
    mysekaiGateLevelOverrides: readOverrideInputs(values.mysekaiGateLevelOverrideInputs)
      .map(({ id, value }) => ({ mysekaiGateId: id, level: value })),
    mysekaiFixtureBonusRate: numbers.mysekaiFixtureBonusRate.value,
    mysekaiFixtureBonusRateOverrides: readOverrideInputs(values.mysekaiFixtureBonusRateOverrideInputs, { min: 0 })
      .map(({ id, value }) => ({ characterId: id, totalBonusRate: value })),
    unitFilters: values.unitFilters,
    attrFilters: values.attrFilters,
    characterFilters: values.characterFilters,
    useCurrentDeck,
    // The current team is the whole answer: nothing else may choose cards.
    fixedCards: useCurrentDeck ? [] : values.fixedCardIds,
    fixedCharacters: run.mode === "challenge" || useCurrentDeck ? [] : values.fixedCharacterIds,
    excludedCards: useCurrentDeck ? [] : values.excludedCardIds,
    singleCardOverrides: values.singleCardOverrides,
    skillOrderStrategy: values.skillOrderStrategy,
    skillReferenceStrategy: values.skillReferenceStrategy,
    specificSkillOrder: values.skillOrderStrategy === "specific"
      ? parseDeckSkillOrderInput(values.specificSkillOrderInput).values
      : [],
    keepAfterTrainingState: values.keepAfterTrainingState,
    supportMasterMax: values.supportMasterMax,
    supportSkillMax: values.supportSkillMax,
    trainingConfig: values.trainingConfig,
  }
}
