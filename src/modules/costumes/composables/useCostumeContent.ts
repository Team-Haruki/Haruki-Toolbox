import { computed, onScopeDispose, watch, type Ref } from "vue"
import type { SekaiRegion } from "@/types"
import { useSettingsStore } from "@/shared/stores/settings"
import { acquireCostumeContent, resolveCostumeContentBaseUrl, type CostumeContentLease } from "../lib/costume-content"

/**
 * Holds the region's 3D content for the part lists read from it, for as long as the caller lives. Holding downloads
 * nothing: the first read opens it.
 */
export function useCostumeContent(region: Ref<SekaiRegion>) {
  const settingsStore = useSettingsStore()
  const baseUrl = computed(() => resolveCostumeContentBaseUrl(settingsStore.currentAssetEndpoint, region.value))
  let held: CostumeContentLease = acquireCostumeContent(baseUrl.value)

  /** The current region's content. */
  function lease(): CostumeContentLease {
    if (held.baseUrl !== baseUrl.value) {
      const previous = held
      held = acquireCostumeContent(baseUrl.value)
      previous.release()
    }
    return held
  }

  watch(baseUrl, () => {
    lease()
  })
  onScopeDispose(() => held.release())

  return { baseUrl, lease }
}
