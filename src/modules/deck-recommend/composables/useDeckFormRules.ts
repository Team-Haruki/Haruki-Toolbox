import { watch } from "vue"
import { DEFAULT_DECK_RECOMMEND_ALGORITHMS, type DeckRecommendLiveType } from "../lib/recommend-options"
import {
  defaultRecommendTarget,
  defaultSkillStrategyForForm,
  isAllowedRecommendTarget,
  isLiveTypeLockedMode,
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
  watch([form.recommendMode, form.recommendTarget, form.liveType], ([mode, , liveType]) => {
    if (keepSkillStrategies) {
      keepSkillStrategies = false
      return
    }
    const strategy = defaultSkillStrategyForForm(mode, form.activeRecommendTarget.value, liveType)
    form.skillOrderStrategy.value = strategy
    form.skillReferenceStrategy.value = strategy
  }, { immediate: true })

  // Bonus and challenge decks only run as solo live, so those modes lock the
  // live type. The choice made before the lock comes back when the mode unlocks
  // again; without this, one visit to the challenge tab silently turned every
  // later event recommendation into a solo-live run.
  let liveTypeBeforeLock: DeckRecommendLiveType | null = null
  watch(form.recommendMode, (mode, previousMode) => {
    const wasLocked = previousMode != null && isLiveTypeLockedMode(previousMode)
    if (isLiveTypeLockedMode(mode)) {
      if (previousMode != null && !wasLocked) {
        liveTypeBeforeLock = form.liveType.value
      }
      form.liveType.value = "solo"
    } else if (wasLocked) {
      // Not solo any more: the page's address or "clear" chose one together with the mode.
      if (form.liveType.value === "solo") {
        form.liveType.value = liveTypeBeforeLock ?? "multi"
      }
      liveTypeBeforeLock = null
    }
  }, { immediate: true })

  watch([form.isWorldBloomSimulation, form.eventSimulationEnabled], ([isWorldBloom]) => {
    if (isWorldBloom && !form.simulatedWorldBloomTurn.value) {
      form.simulatedWorldBloomTurn.value = "1"
    }
  })
}
