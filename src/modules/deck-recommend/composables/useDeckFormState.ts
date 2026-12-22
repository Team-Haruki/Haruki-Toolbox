import { computed, ref, type Ref } from "vue"
import {
  createDeckFormSignature,
  createDefaultDeckForm,
  DECK_RECOMMEND_CUSTOM_SIMULATED_UNIT,
  isDeckRecommendUnit,
  type DeckFormValues,
} from "../lib/form-fields"
import { defaultRecommendTarget, isAllowedRecommendTarget, isLiveTypeLockedMode } from "../lib/recommend-form-utils"
import type { DeckRecommendAlgorithm, DeckRecommendLiveType, DeckRecommendTarget, DeckRecommendUnitType } from "../lib/recommend-options"

/** One ref per field of the form. */
export type DeckFormRefs = { [Key in keyof DeckFormValues]: Ref<DeckFormValues[Key]> }

/**
 * The deck form while it is edited: its fields and what follows from them
 * alone. Which fields there are, their defaults and how they are stored is in
 * `lib/form-fields`; `useDeckFormRules` changes one field after another.
 */
export function useDeckFormState(initial: DeckFormValues) {
  const fields = Object.fromEntries(
    Object.entries(initial).map(([key, value]) => [key, ref(value)]),
  ) as unknown as DeckFormRefs
  const { recommendMode, recommendTarget, simulatedEventMode, simulatedEventUnit } = fields

  const keys = Object.keys(initial) as (keyof DeckFormValues)[]
  const values = computed(() => Object.fromEntries(keys.map((key) => [key, fields[key].value])) as DeckFormValues)

  function fill(next: Partial<DeckFormValues>) {
    for (const [key, value] of Object.entries(next)) {
      (fields[key as keyof DeckFormValues] as Ref<unknown>).value = value
    }
  }

  const isEventLikeMode = computed(() =>
    recommendMode.value === "event" || recommendMode.value === "bonus" || recommendMode.value === "mysekai",
  )
  const isEventSimulationActive = computed(() => fields.eventSimulationEnabled.value && isEventLikeMode.value)
  const isMemoryEventSimulation = computed(() => simulatedEventMode.value === "memory_event")
  const isWorldBloomSimulation = computed(() => simulatedEventMode.value === "world_bloom")

  return {
    ...fields,
    /** All fields at once, the way `lib/form-fields` takes them. */
    values,
    /** Changes when a result on screen no longer belongs to the form. */
    signature: computed(() => createDeckFormSignature(values.value)),
    fill,
    /** Every field as in an untouched form, except the ones given. */
    reset: (kept: Partial<DeckFormValues>) => fill({ ...createDefaultDeckForm(), ...kept }),

    isEventLikeMode,
    isLiveTypeLocked: computed(() => isLiveTypeLockedMode(recommendMode.value)),
    /** Bonus and challenge decks run as solo live; the choice in `liveType` counts again in the other modes. */
    activeLiveType: computed<DeckRecommendLiveType>(() =>
      isLiveTypeLockedMode(recommendMode.value) ? "solo" : fields.liveType.value,
    ),
    activeRecommendTarget: computed<DeckRecommendTarget>(() =>
      isAllowedRecommendTarget(recommendTarget.value, recommendMode.value)
        ? recommendTarget.value
        : defaultRecommendTarget(recommendMode.value),
    ),
    /** Bonus targets are solved by DFS only. */
    activeAlgorithms: computed<DeckRecommendAlgorithm[]>(() =>
      recommendMode.value === "bonus" ? ["dfs"] : fields.selectedAlgorithms.value,
    ),
    isEventSimulationActive,
    isMemoryEventSimulation,
    isWorldBloomSimulation,
    isCustomBonusSimulation: computed(() =>
      isEventSimulationActive.value
      && !isWorldBloomSimulation.value
      && !isMemoryEventSimulation.value
      && simulatedEventUnit.value === DECK_RECOMMEND_CUSTOM_SIMULATED_UNIT,
    ),
    /** The unit of the simulated event; null for hand-picked bonus characters. */
    activeSimulatedEventUnit: computed<DeckRecommendUnitType | null>(() =>
      simulatedEventUnit.value && isDeckRecommendUnit(simulatedEventUnit.value) ? simulatedEventUnit.value : null,
    ),
  }
}

export type DeckFormState = ReturnType<typeof useDeckFormState>
