import { computed, ref, shallowRef, watch, type ComputedRef, type Ref, type ShallowRef } from "vue"
import { describeErrorCause } from "@/lib/error-utils"
import type { SekaiRegion } from "@/types"
import { useSekaiDataStore } from "@/shared/stores/sekai-data"
import { useSekaiCatalogStore, type CatalogResourceBuilder } from "@/shared/sekai/catalog-store"
import type { MasterExtract } from "@/shared/sekai/master-extracts"

export type UseCatalogResourceOptions = {
  musicMetas?: boolean
  /** Files that may be absent for some regions; they resolve to `[]`. */
  optional?: readonly string[]
  /** When false the raw files are dropped once the value is built (see the store). */
  keepRaw?: boolean
  /** Extracts to read in place of whole tables (see the store). */
  extracts?: readonly MasterExtract[]
  /** When false the resource is not loaded (e.g. detail extras for a missing id). */
  enabled?: Ref<boolean>
}

export type CatalogResource<T> = {
  data: ShallowRef<T | null>
  /** True while the first load for the current region is in flight (no data yet). */
  loading: Ref<boolean>
  /** True during any load, including background refreshes that keep stale data visible. */
  refreshing: Ref<boolean>
  error: Ref<string | null>
  /**
   * Non-fatal: data is on screen but the region's last remote check failed
   * (offline / CDN down), so it may lag behind the live game.
   */
  warning: ComputedRef<string | null>
  ready: ComputedRef<boolean>
  /** Downloads the files again whatever the cache holds (retry after an error). */
  reload: () => Promise<void>
  /** Looks for a newer master version, as a mount does; the "refresh" of account pages. */
  revalidate: () => Promise<void>
}

/**
 * The warning a consumer should show for a resource: its own load warning
 * when it has one, else the region's last refresh failure as long as data is
 * on screen. Pure so the cache-first + background-refresh contract has a test.
 */
export function resolveCatalogResourceWarning(input: {
  hasData: boolean
  loadWarning: string | null
  regionError: string | null
}): string | null {
  if (input.loadWarning) {
    return input.loadWarning
  }
  return input.hasData && input.regionError ? input.regionError : null
}

/**
 * Reactive wrapper around `useSekaiCatalogStore().getResource`: loads the
 * built value for the current catalog region, reloads when the region or its
 * master version changes, and keeps stale data on screen while refreshing.
 * Account pages follow the selected account's server and pass a null region
 * while there is none: the resource is then empty and loads nothing.
 *
 * `key` is a contract (see the store): declare each key once, next to its
 * files and builder, and import that declaration everywhere it is needed.
 */
export function useCatalogResource<T>(
  region: Ref<SekaiRegion | null>,
  key: string,
  files: readonly string[],
  build: CatalogResourceBuilder<T>,
  options: UseCatalogResourceOptions = {},
): CatalogResource<T> {
  const catalogStore = useSekaiCatalogStore()
  const sekaiDataStore = useSekaiDataStore()

  const data = shallowRef<T | null>(region.value ? catalogStore.peek<T>(region.value, key) : null)
  const regionState = () => region.value ? sekaiDataStore.regionStates[region.value] : null
  const loading = ref(false)
  const refreshing = ref(false)
  const error = ref<string | null>(null)
  const loadWarning = ref<string | null>(null)
  // Cache-first loads return before the remote check finishes; its outcome
  // only shows up in the region state, hence the derived warning.
  const warning = computed(() => resolveCatalogResourceWarning({
    hasData: data.value != null,
    loadWarning: loadWarning.value,
    regionError: regionState()?.error ?? null,
  }))
  let loadToken = 0
  let loadedRegion: SekaiRegion | null = data.value ? region.value : null

  async function load(force = false) {
    if (options.enabled && !options.enabled.value) {
      if (loadedRegion !== region.value) {
        // Another server's data must not stand in while this one waits its turn.
        loadToken += 1
        data.value = null
        loadedRegion = null
        loading.value = false
        refreshing.value = false
        error.value = null
        loadWarning.value = null
      }
      return
    }
    const targetRegion = region.value
    const token = ++loadToken
    if (targetRegion == null) {
      data.value = null
      loadedRegion = null
      loading.value = false
      refreshing.value = false
      error.value = null
      loadWarning.value = null
      return
    }
    if (loadedRegion !== targetRegion) {
      // Region switch: stale data belongs to another server.
      data.value = catalogStore.peek<T>(targetRegion, key)
      loadedRegion = data.value ? targetRegion : null
    }
    loading.value = data.value == null
    refreshing.value = true
    error.value = null
    try {
      const result = await catalogStore.getResource<T>(targetRegion, key, files, build, {
        force,
        musicMetas: options.musicMetas,
        optional: options.optional,
        keepRaw: options.keepRaw,
        extracts: options.extracts,
      })
      if (token !== loadToken) {
        return
      }
      data.value = result.value
      loadWarning.value = result.warning
      loadedRegion = targetRegion
    } catch (loadError) {
      if (token !== loadToken) {
        return
      }
      error.value = describeErrorCause(loadError)
      if (loadedRegion !== targetRegion) {
        data.value = null
      }
    } finally {
      if (token === loadToken) {
        loading.value = false
        refreshing.value = false
      }
    }
  }

  // One source per value: a getter that returns a new array would load again
  // on every progress or error patch of the region state, and a failed check
  // would then start the next one without end.
  watch(
    [
      () => region.value,
      () => regionState()?.masterFetchVersion ?? null,
      () => options.enabled?.value ?? true,
    ],
    () => {
      void load()
    },
    { immediate: true },
  )

  return {
    data,
    loading,
    refreshing,
    error,
    warning,
    ready: computed(() => data.value != null && !loading.value),
    reload: () => load(true),
    revalidate: () => load(),
  }
}
