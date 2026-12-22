import { afterAll, beforeEach, describe, expect, mock, spyOn, test } from "bun:test"
import { createPinia, setActivePinia } from "pinia"
import { effectScope, nextTick, ref } from "vue"
import type { SekaiRegion } from "@/types"
import { detectDeviceProfile } from "@/lib/device-profile"
import { requireReadableRows } from "./master-shape"

const storage = {
  length: 0, clear: () => undefined, getItem: () => null, key: () => null,
  removeItem: () => undefined, setItem: () => undefined,
}
Object.defineProperty(globalThis, "localStorage", { value: storage, configurable: true })
Object.defineProperty(globalThis, "sessionStorage", { value: storage, configurable: true })

// mock.module patches the real module in place, so keep it to restore.
const cache = await import("@/shared/sekai/cache")
const realReadMasterFiles = cache.readSekaiMasterFiles
let stored: Record<string, unknown> = {}
const readMasterFiles = mock(async (_region: SekaiRegion, names: readonly string[]) =>
  Object.fromEntries(names.filter((name) => name in stored).map((name) => [name, stored[name]])))
await mock.module("@/shared/sekai/cache", () => ({ ...cache, readSekaiMasterFiles: readMasterFiles }))
afterAll(async () => {
  await mock.module("@/shared/sekai/cache", () => ({ ...cache, readSekaiMasterFiles: realReadMasterFiles }))
})

const { rawCacheLimit, useSekaiCatalogStore } = await import("./catalog-store")
const { useCatalogResource } = await import("./use-catalog-resource")
const { useSekaiDataStore } = await import("@/shared/stores/sekai-data")

type EnsureOptions = { force?: boolean; files?: readonly string[] }

/** A region whose metadata lists `files`; `onEnsure` plays the download worker. */
function useRegionWithFiles(files: string[], onEnsure: (options: EnsureOptions) => void = () => {}) {
  const dataStore = useSekaiDataStore()
  dataStore.regionStates.jp = { ...dataStore.regionStates.jp, masterFetchVersion: "v1", files, checkedAt: 1 }
  const ensureRegionData = mock(async (_region: SekaiRegion, options: EnsureOptions = {}) => onEnsure(options))
  dataStore.ensureRegionData = ensureRegionData
  return ensureRegionData
}

const settle = () => new Promise((resolve) => setTimeout(resolve))

beforeEach(() => {
  setActivePinia(createPinia())
  stored = {}
  readMasterFiles.mockClear()
})

describe("catalog store", () => {
  test("downloads a listed file again when its record is gone, instead of building an empty catalog", async () => {
    const ensure = useRegionWithFiles(["cards"], (options) => {
      if (options.force) {
        stored.cards = [{ id: 1 }]
      }
    })
    const { value } = await useSekaiCatalogStore().getResource("jp", "test/cards", ["cards"], (files) => files.cards)
    expect(value).toEqual([{ id: 1 }])
    expect(ensure.mock.calls.filter(([, options]) => options?.force)).toHaveLength(1)
  })

  test("fails when the download does not bring the file back", async () => {
    useRegionWithFiles(["cards"])
    await expect(useSekaiCatalogStore().readFiles("jp", ["cards"])).rejects.toThrow("Sekai master files missing for jp: cards")
  })

  test("keeps raw files for the next reader unless told not to", async () => {
    useRegionWithFiles(["cards", "gachas"])
    stored = { cards: [{ id: 1 }], gachas: [{ id: 2 }] }
    const store = useSekaiCatalogStore()

    await store.readFiles("jp", ["cards"], { keepRaw: false })
    await store.readFiles("jp", ["cards"], { keepRaw: false })
    expect(readMasterFiles).toHaveBeenCalledTimes(2)

    await store.readFiles("jp", ["gachas"])
    await store.readFiles("jp", ["gachas"])
    expect(readMasterFiles).toHaveBeenCalledTimes(3)
  })

  test("a builder that cannot read the files fails, says which data it was, and is asked again", async () => {
    useRegionWithFiles(["cards"])
    stored = { cards: [{ cardId: 1 }] }
    const report = spyOn(console, "error").mockImplementation(() => {})
    const store = useSekaiCatalogStore()
    const build = mock((files: Record<string, unknown>) => {
      requireReadableRows("cards", files.cards, 0)
      return []
    })

    await expect(store.getResource("jp", "test/index", ["cards"], build)).rejects.toThrow("only 0 of 1 rows")
    expect(report.mock.calls[0][0]).toContain("test/index for jp (version v1)")
    await expect(store.getResource("jp", "test/index", ["cards"], build)).rejects.toThrow()
    expect(build).toHaveBeenCalledTimes(2)
    expect(store.peek("jp", "test/index")).toBeNull()
    report.mockRestore()
  })

  test("keeps fewer raw files on a phone that does not report its memory", () => {
    const iphone = detectDeviceProfile({ userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)", maxTouchPoints: 5 })
    const desktop = detectDeviceProfile({ userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64)", deviceMemory: 8 })
    expect(rawCacheLimit(iphone)).toBeLessThan(rawCacheLimit(desktop))
  })

  test("a resource can drop its raw files and still serve the built value", async () => {
    useRegionWithFiles(["cards"])
    stored = { cards: [{ id: 1 }] }
    const store = useSekaiCatalogStore()
    const count = () => store.getResource("jp", "test/count", ["cards"], (files) => (files.cards as unknown[]).length, { keepRaw: false })

    expect((await count()).value).toBe(1)
    expect((await count()).value).toBe(1)
    expect(readMasterFiles).toHaveBeenCalledTimes(1)

    // Nobody else finds the raw array in memory.
    await store.readFiles("jp", ["cards"])
    expect(readMasterFiles).toHaveBeenCalledTimes(2)
  })
})

describe("useCatalogResource", () => {
  test("is empty and loads nothing while there is no region, then follows it", async () => {
    const ensure = useRegionWithFiles(["cards"])
    stored = { cards: [{ id: 1 }] }
    const region = ref<SekaiRegion | null>(null)
    const scope = effectScope()
    const resource = scope.run(() => useCatalogResource(region, "test/cards", ["cards"], (files) => files.cards))!

    expect(resource.data.value).toBeNull()
    expect(resource.loading.value).toBe(false)
    expect(ensure).not.toHaveBeenCalled()

    region.value = "jp"
    await nextTick()
    expect(resource.loading.value).toBe(true)
    await resource.revalidate()
    expect(resource.data.value).toEqual([{ id: 1 }])

    region.value = null
    await nextTick()
    expect(resource.data.value).toBeNull()
    expect(resource.loading.value).toBe(false)
    scope.stop()
  })

  // A failed check writes its error into the region state. Loading again for
  // that would start the next check, without end while the CDN is down.
  test("checks again for a new master version, not for progress or a failed check", async () => {
    const ensure = useRegionWithFiles(["cards"])
    stored = { cards: [{ id: 1 }] }
    const { regionStates } = useSekaiDataStore()
    const scope = effectScope()
    scope.run(() => useCatalogResource(ref<SekaiRegion | null>("jp"), "test/cards", ["cards"], (files) => files.cards))
    await settle()
    expect(ensure).toHaveBeenCalledTimes(1)

    regionStates.jp = { ...regionStates.jp, refreshing: true, progress: 40 }
    await settle()
    regionStates.jp = { ...regionStates.jp, refreshing: false, error: "Failed to fetch" }
    await settle()
    expect(ensure).toHaveBeenCalledTimes(1)

    regionStates.jp = { ...regionStates.jp, masterFetchVersion: "v2" }
    await settle()
    expect(ensure).toHaveBeenCalledTimes(2)
    scope.stop()
  })
})
