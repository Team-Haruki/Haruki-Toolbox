import { afterEach, expect, it } from "bun:test"
import { effectScope, nextTick, ref, type EffectScope } from "vue"
import { useClampedOverrideInputs } from "./useClampedOverrideInputs"

let scope: EffectScope | null = null
afterEach(() => scope?.stop())

it("keeps a saved list while the region's data is read, then holds it to that region", async () => {
  scope = effectScope()
  const inputs = ref<Record<string, string>>({ 1: "50", 2: "8", 9: "3" })
  const options = ref<{ id: number; maxLevel: number }[]>([])
  const rows = scope.run(() => useClampedOverrideInputs({ inputs, options, max: (option) => option.maxLevel }))!
  await nextTick()
  expect(inputs.value).toEqual({ 1: "50", 2: "8", 9: "3" })
  expect(rows.value).toEqual([])

  options.value = [{ id: 1, maxLevel: 20 }, { id: 2, maxLevel: 20 }]
  await nextTick()
  expect(inputs.value).toEqual({ 1: "20", 2: "8" })
  expect(rows.value).toEqual([{ id: 1, value: 20 }, { id: 2, value: 8 }])

  // A region change empties the options before the next region's arrive.
  options.value = []
  await nextTick()
  expect(inputs.value).toEqual({ 1: "20", 2: "8" })
})
