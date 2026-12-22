import { beforeEach, expect, mock, test } from "bun:test"
import { createPinia, setActivePinia } from "pinia"
import { effectScope, nextTick, ref } from "vue"
import type { SekaiRegion } from "@/types"

const storage = {
  length: 0, clear: () => undefined, getItem: () => null, key: () => null,
  removeItem: () => undefined, setItem: () => undefined,
}
Object.defineProperty(globalThis, "localStorage", { value: storage, configurable: true })
Object.defineProperty(globalThis, "sessionStorage", { value: storage, configurable: true })

const { useSekaiCatalogStore } = await import("@/shared/sekai/catalog-store")
const { useSekaiDataStore } = await import("@/shared/stores/sekai-data")
const { useCardCostumes } = await import("./useCardCostumes")

beforeEach(() => {
  setActivePinia(createPinia())
})

// Every read starts a version check, and a failed one patches the region
// state: reading again for that would repeat both without end.
test("reads the costumes again for another card or master version, not for a failed check", async () => {
  const { regionStates } = useSekaiDataStore()
  const readFiles = mock(async () => ({ cardCostume3ds: [], costume3ds: [] }))
  useSekaiCatalogStore().readFiles = readFiles
  const cardId = ref<number | null>(1)
  const scope = effectScope()
  scope.run(() => useCardCostumes(ref<SekaiRegion>("jp"), cardId))
  expect(readFiles).toHaveBeenCalledTimes(1)

  regionStates.jp = { ...regionStates.jp, progress: 0, error: "Failed to fetch" }
  await nextTick()
  expect(readFiles).toHaveBeenCalledTimes(1)

  regionStates.jp = { ...regionStates.jp, masterFetchVersion: "v2" }
  await nextTick()
  expect(readFiles).toHaveBeenCalledTimes(2)

  cardId.value = 2
  await nextTick()
  expect(readFiles).toHaveBeenCalledTimes(3)
  scope.stop()
})
