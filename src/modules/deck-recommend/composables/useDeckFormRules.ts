import { watch } from "vue"
import { DEFAULT_DECK_RECOMMEND_ALGORITHMS } from "../lib/recommend-options"
import {
  defaultRecommendTarget,
  defaultSkillStrategyForForm,
  isAllowedRecommendTarget,
} from "../lib/recommend-form-utils"
import type { DeckFormState } from "./useDeckFormState"

/**
 * What one field of the deck form does to the others. Call it once the saved
 * form and the page's address are in the fields: from then on every change
 * counts as the player's.
 */
export function useDeckFormRules(form: DeckFormState, options: { keepSkillStrategies: boolean }) {
  watch(form.algorithmSelectionMode, (mode) => {
    if (mode === "auto") {
      form.selectedAlgorithms.value = [...DEFAULT_DECK_RECOMMEND_ALGORITHMS]
    }
  }, { immediate: true })

  watch(form.recommendMode, (mode) => {
    if (!form.isEventLikeMode.value) {
      form.eventSimulationEnabled.value = false
    }
    if (mode === "challenge") {
      form.useCurrentDeck.value = false
      form.fixedCharacterIds.value = []
    }
    if (!isAllowedRecommendTarget(form.recommendTarget.value, mode)) {
      form.recommendTarget.value = defaultRecommendTarget(mode)
    }
  }, { immediate: true })

  // Saved strategies survive the first look at the form; after that each
  // mode, target and live type starts from its own.
  let keepSkillStrategies = options.keepSkillStrategies
  watch([form.recommendMode, form.recommendTarget, form.activeLiveType], ([mode, , liveType]) => {
    if (keepSkillStrategies) {
      keepSkillStrategies = false
      return
    }
    const strategy = defaultSkillStrategyForForm(mode, form.activeRecommendTarget.value, liveType)
    form.skillOrderStrategy.value = strategy
    form.skillReferenceStrategy.value = strategy
  }, { immediate: true })

  watch([form.isWorldBloomSimulation, form.eventSimulationEnabled], ([isWorldBloom]) => {
    if (isWorldBloom && !form.simulatedWorldBloomTurn.value) {
      form.simulatedWorldBloomTurn.value = "1"
    }
  })
}
