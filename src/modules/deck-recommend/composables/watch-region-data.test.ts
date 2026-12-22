import { afterEach, expect, it } from "bun:test"
import { effectScope, nextTick, ref, type EffectScope } from "vue"
import type { SekaiRegion } from "@/types"
import { watchRegionData } from "./watch-region-data"

let scope: EffectScope | null = null
afterEach(() => scope?.stop())

it("loads again for other data, not for every step of a download", async () => {
  scope = effectScope()
  let loads = 0
  const region = ref<SekaiRegion>("jp")
  const state = ref({ masterFetchVersion: "1", musicMetasUpdatedAt: 5, files: ["cards"], progress: 0 })
  scope.run(() => watchRegionData({ region, ready: ref(true), state }, () => { loads += 1 }))

  for (let progress = 1; progress <= 5; progress += 1) {
    state.value = { ...state.value, files: [...state.value.files], progress }
    await nextTick()
  }
  expect(loads).toBe(0)

  state.value = { ...state.value, masterFetchVersion: "2" }
  await nextTick()
  state.value = { ...state.value, files: ["cards", "events"] }
  await nextTick()
  region.value = "tw"
  await nextTick()
  expect(loads).toBe(3)
})
