import { serveTestMirror, until, type TestMirror } from "./costume-mirror-fixtures"
import { afterEach, beforeEach, expect, spyOn, test } from "bun:test"
import { createPinia, setActivePinia } from "pinia"
import { effectScope, ref, type EffectScope } from "vue"
import type { SekaiRegion } from "@/types"
import { resetAssetHostState } from "@/shared/sekai/asset-image-fallback"

const { useDefaultOutfits } = await import("./useDefaultOutfits")

let mirror: TestMirror
let scope: EffectScope

beforeEach(() => {
  // import.meta.env is process.env under bun: a developer's own mirror root stays out of the tests.
  delete process.env.VITE_HARUKI_COSTUME3D_CONTENT_ROOT
  mirror = serveTestMirror()
  setActivePinia(createPinia())
  scope = effectScope()
})

afterEach(() => {
  scope.stop()
  mirror.restore()
  resetAssetHostState()
})

test("loads the lenders' outfits when they are wanted, and only the failed one again", async () => {
  const log = spyOn(console, "error").mockImplementation(() => {})
  mirror.missing.add(2)
  const enabled = ref(false)
  const lent = scope.run(() => useDefaultOutfits(ref<SekaiRegion>("cn"), ref([1, 2]), enabled))!
  expect(lent.loading.value.size).toBe(0)
  expect(mirror.requested).toEqual([])

  enabled.value = true
  await until(() => lent.outfits.value.size > 0 && lent.loading.value.size === 0)
  expect(lent.outfits.value.get(1)?.map(({ bodyCostume3dId, preset }) => [bodyCostume3dId, preset])).toEqual([[101, true]])
  expect([...lent.errors.value.keys()]).toEqual([2])
  expect(lent.errors.value.get(2)).toEndWith("/raw-bundles/cn/android/master/characters/2.json: HTTP 404")

  mirror.missing.clear()
  const before = mirror.requested.length
  await lent.reload()
  expect([...lent.outfits.value.keys()]).toEqual([1, 2])
  expect(lent.errors.value.size).toBe(0)
  expect(mirror.requested.slice(before).filter((path) => path.includes("characters/"))).toEqual(["cn/master/characters/2.json"])
  log.mockRestore()
})
