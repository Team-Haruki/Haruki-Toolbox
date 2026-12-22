import { computed, watch, type Ref } from "vue"
import { clampOverrideInputs, readOverrideInputs, type OverrideInputs, type OverrideMax } from "../lib/override-inputs"

/**
 * Keeps an override list within what the region offers and returns its usable
 * rows. The options are empty until the region's data is read, and again right
 * after a region change: a saved list waits for them instead of being emptied.
 */
export function useClampedOverrideInputs<T extends { id: number }>(input: {
  inputs: Ref<OverrideInputs>
  options: Readonly<Ref<readonly T[]>>
  max: (option: T) => number
  min?: number
}) {
  const optionsById = computed(() => new Map(input.options.value.map((option) => [option.id, option])))
  const maxOf: OverrideMax = (id) => {
    const option = optionsById.value.get(id)
    return option && input.max(option)
  }

  watch(input.options, (options) => {
    if (options.length === 0) {
      return
    }
    const clamped = clampOverrideInputs(input.inputs.value, { min: input.min, maxOf })
    if (JSON.stringify(clamped) !== JSON.stringify(input.inputs.value)) {
      input.inputs.value = clamped
    }
  }, { immediate: true })

  return computed(() => readOverrideInputs(input.inputs.value, { min: input.min, maxOf }))
}
