import { computed } from "vue"
import { useI18n } from "vue-i18n"
import { algorithmLabel } from "../lib/deck-result-metrics"
import {
  DECK_RECOMMEND_ALGORITHMS,
  DECK_RECOMMEND_CUSTOM_SIMULATED_UNIT,
  DECK_RECOMMEND_EVENT_ATTRS,
  DECK_RECOMMEND_EVENT_SIMULATION_MODES,
  DECK_RECOMMEND_EXECUTION_MODES,
  DECK_RECOMMEND_LIVE_TYPES,
  DECK_RECOMMEND_MODES,
  DECK_RECOMMEND_SKILL_ORDER_STRATEGIES,
  DECK_RECOMMEND_SKILL_REFERENCE_STRATEGIES,
  DECK_RECOMMEND_UNITS,
  DECK_RECOMMEND_WORLD_BLOOM_TURNS,
  type DeckRecommendEventSimulationMode,
  type DeckRecommendSimulatedEventUnitValue,
} from "../lib/form-fields"
import { allowedRecommendTargets } from "../lib/recommend-form-utils"
import type { DeckRecommendMode, DeckRecommendTarget } from "../lib/recommend-options"
import type { DeckFormState } from "./useDeckFormState"

type DeckFormOption<T extends string = string> = { value: T; label: string }

const EVENT_SIMULATION_MODE_LABELS: Record<DeckRecommendEventSimulationMode, string> = {
  marathon: "deckRecommend.eventTypes.marathon",
  cheerful_carnival: "deckRecommend.eventTypes.cheerfulCarnival",
  memory_event: "deckRecommend.eventTypes.memoryEvent",
  world_bloom: "deckRecommend.eventTypes.worldBloom",
}

/** What the selects of the deck form offer, in the order they show it. */
export function useDeckFormOptions(form: DeckFormState) {
  const { t } = useI18n()

  function labelled<T extends string>(values: readonly T[], label: (value: T) => string) {
    return computed<DeckFormOption<T>[]>(() => values.map((value) => ({ value, label: label(value) })))
  }

  function targetLabel(target: DeckRecommendTarget, mode: DeckRecommendMode): string {
    // Events and MySekai count points where the other modes count score.
    return target === "score" && mode !== "challenge" && mode !== "max"
      ? t("deckRecommend.targets.pt")
      : t(`deckRecommend.targets.${target}`)
  }

  const unitOptions = labelled(DECK_RECOMMEND_UNITS, (value) => t(`deckRecommend.eventUnits.${value}`))

  return {
    modeOptions: labelled(DECK_RECOMMEND_MODES, (value) => t(`deckRecommend.modes.${value}`)),
    recommendTargetOptions: computed<DeckFormOption<DeckRecommendTarget>[]>(() => {
      const mode = form.recommendMode.value
      return allowedRecommendTargets(mode).map((value) => ({ value, label: targetLabel(value, mode) }))
    }),
    activeRecommendTargetLabel: computed(() => targetLabel(form.activeRecommendTarget.value, form.recommendMode.value)),
    liveTypeOptions: labelled(DECK_RECOMMEND_LIVE_TYPES, (value) => t(`deckRecommend.liveTypes.${value}`)),
    algorithmOptions: labelled(DECK_RECOMMEND_ALGORITHMS, (value) => algorithmLabel(t, value)),
    executionModeOptions: labelled(DECK_RECOMMEND_EXECUTION_MODES, (value) => t(`deckRecommend.executionModes.${value}`)),
    eventSimulationModeOptions: labelled(DECK_RECOMMEND_EVENT_SIMULATION_MODES, (value) => t(EVENT_SIMULATION_MODE_LABELS[value])),
    eventAttrOptions: labelled(DECK_RECOMMEND_EVENT_ATTRS, (value) => t(`deckRecommend.eventAttrs.${value}`)),
    unitFilterOptions: unitOptions,
    eventUnitOptions: computed<DeckFormOption<DeckRecommendSimulatedEventUnitValue>[]>(() => form.isMemoryEventSimulation.value
      ? unitOptions.value
      : [...unitOptions.value, {
          value: DECK_RECOMMEND_CUSTOM_SIMULATED_UNIT,
          label: t("deckRecommend.options.eventSimulation.customBonusUnit"),
        }]),
    worldBloomTurnOptions: labelled(DECK_RECOMMEND_WORLD_BLOOM_TURNS, (turn) =>
      t("deckRecommend.options.eventSimulation.worldBloomTurnOption", { turn })),
    skillReferenceStrategyOptions: labelled(DECK_RECOMMEND_SKILL_REFERENCE_STRATEGIES, (value) => t(`deckRecommend.skillStrategies.${value}`)),
    skillOrderStrategyOptions: labelled(DECK_RECOMMEND_SKILL_ORDER_STRATEGIES, (value) => t(`deckRecommend.skillStrategies.${value}`)),
    boostOptions: labelled(Array.from({ length: 11 }, (_, value) => String(value)), (value) =>
      t("deckRecommend.options.filters.boostOption", { value })),
  }
}
