import { serveTestMirror, until, type TestMirror } from "./costume-mirror-fixtures"
import { afterEach, beforeEach, expect, spyOn, test } from "bun:test"
import { createPinia, setActivePinia } from "pinia"
import { effectScope, ref, type EffectScope } from "vue"
import type { SekaiRegion } from "@/types"
import { resetAssetHostState } from "@/shared/sekai/asset-image-fallback"

const { useCostumeRoleData } = await import("./useCostumeRoleData")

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

function open(id: number | null, server: SekaiRegion) {
  const region = ref<SekaiRegion>(server)
  const characterId = ref(id)
  const role = scope.run(() => useCostumeRoleData(region, characterId, ref("light_sound")))!
  return { region, characterId, role }
}

test("lists a role's parts, and never the last role's while the next one loads", async () => {
  const { characterId, role } = open(1, "jp")
  expect(role.loading.value).toBe(true)
  await until(() => !role.loading.value)
  expect(role.error.value).toBeNull()
  expect(role.data.value?.options.body.map(({ id }) => id)).toEqual([101, 102])
  expect(role.data.value?.defaults).toMatchObject({ bodyCostume3dId: 101, headCostume3dId: 111, hairCostume3dId: 121 })

  characterId.value = 2
  expect([role.data.value, role.loading.value]).toEqual([null, true])
  await until(() => role.data.value !== null)
  expect(role.data.value?.options.hair.map(({ id }) => id)).toEqual([221])

  // going back asks for nothing
  const before = mirror.requested.length
  characterId.value = 1
  await until(() => role.data.value !== null)
  expect(mirror.requested).toHaveLength(before)
})

test("a file that is not there is named, and a reload asks again from the mirror's version", async () => {
  const log = spyOn(console, "error").mockImplementation(() => {})
  mirror.missing.add(1)
  const { role } = open(1, "tw")
  await until(() => role.error.value !== null)
  expect(role.error.value).toEndWith("/raw-bundles/tw/android/master/characters/1.json: HTTP 404")
  expect([role.data.value, role.loading.value]).toEqual([null, false])

  mirror.missing.clear()
  await role.reload()
  expect(role.data.value).not.toBeNull()
  expect(role.error.value).toBeNull()
  expect(mirror.requested.filter((path) => path === "tw/current.json")).toHaveLength(2)
  log.mockRestore()
})

test("a costume of a later day is not on the rack yet", async () => {
  mirror.sources = [{ costume3dId: 102, source: "shop", releaseAt: Date.now() + 60_000 }]
  const { role } = open(1, "kr")
  await until(() => role.data.value !== null)
  expect(role.data.value?.options.body.map(({ id }) => id)).toEqual([101])
})

test("nothing is asked for while there is no character", async () => {
  const { role } = open(null, "en")
  expect([role.data.value, role.loading.value, role.error.value]).toEqual([null, false, null])
  expect(mirror.requested).toEqual([])
})
