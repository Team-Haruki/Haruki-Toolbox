import { beforeEach, describe, expect, test } from "bun:test"
import { createPinia, setActivePinia } from "pinia"
import { effectScope, nextTick, ref } from "vue"
import { TranslatedError } from "@/lib/translated-error"
import type { SekaiRegion } from "@/types"
import { useSekaiCatalogStore } from "./catalog-store"
import { resolveCatalogResourceWarning, useCatalogResource } from "./use-catalog-resource"

describe("resolveCatalogResourceWarning", () => {
  test("prefers the resource's own load warning", () => {
    expect(resolveCatalogResourceWarning({
      hasData: true,
      loadWarning: "Failed to fetch manifest",
      regionError: "other",
    })).toBe("Failed to fetch manifest")
  })

  test("surfaces the region's failed background refresh while cached data is on screen", () => {
    expect(resolveCatalogResourceWarning({
      hasData: true,
      loadWarning: null,
      regionError: "Timed out fetching version",
    })).toBe("Timed out fetching version")
  })

  test("is silent without data (the error state owns that case) or without a failure", () => {
    expect(resolveCatalogResourceWarning({ hasData: false, loadWarning: null, regionError: "down" })).toBeNull()
    expect(resolveCatalogResourceWarning({ hasData: true, loadWarning: null, regionError: null })).toBeNull()
    expect(resolveCatalogResourceWarning({ hasData: true, loadWarning: "", regionError: "" })).toBeNull()
  })
})

describe("a resource that waits its turn", () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  test("does not keep another server's data while it waits", async () => {
    const store = useSekaiCatalogStore()
    const asked: string[] = []
    store.getResource = (async (region: SekaiRegion) => {
      asked.push(region)
      return { value: `gachas of ${region}`, warning: null }
    }) as unknown as typeof store.getResource
    const region = ref<SekaiRegion>("jp")
    const enabled = ref(true)
    const scope = effectScope()
    const resource = scope.run(() => useCatalogResource(region, "test-gachas", ["gachas.json"], () => "", { enabled }))
    await nextTick()
    expect(resource?.data.value).toBe("gachas of jp")

    enabled.value = false
    await nextTick()
    expect(resource?.data.value).toBe("gachas of jp")
    region.value = "en"
    await nextTick()
    expect(resource?.data.value).toBeNull()

    enabled.value = true
    await nextTick()
    await nextTick()
    expect(resource?.data.value).toBe("gachas of en")
    expect(asked).toEqual(["jp", "en"])
    scope.stop()
  })

  test("does not keep another server's error while it waits", async () => {
    const store = useSekaiCatalogStore()
    store.getResource = (async () => {
      throw new TranslatedError("not loaded")
    }) as unknown as typeof store.getResource
    const region = ref<SekaiRegion>("jp")
    const enabled = ref(true)
    const scope = effectScope()
    const resource = scope.run(() => useCatalogResource(region, "test-gachas", ["gachas.json"], () => "", { enabled }))
    await nextTick()
    await nextTick()
    expect(resource?.error.value).toBe("not loaded")

    enabled.value = false
    region.value = "en"
    await nextTick()
    expect(resource?.error.value).toBeNull()
    scope.stop()
  })
})
