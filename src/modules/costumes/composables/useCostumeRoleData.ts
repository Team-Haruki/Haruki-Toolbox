import { ref, shallowRef, watch, type Ref } from "vue"
import { describeErrorCause } from "@/lib/error-utils"
import { resolvePjsk3dRuntimeBaseUrl, resolvePjsk3dRuntimeFallbackBaseUrl } from "@/shared/sekai/data-sources"
import { loadWithAssetFallback } from "@/shared/sekai/asset-fallback"
import { fetchWithTimeout, readWhileArriving } from "@/lib/fetch-with-timeout"
import type { SekaiRegion } from "@/types"
import type { SekaiAssetEndpointPreference } from "@/shared/sekai/types"
import {
  buildRuntimeCostumeNameMap,
  listRuntimeCostumeOptions,
  resolveRoleDefaults,
  type CostumeRoleDefaults,
  type CostumeSlot,
  type RuntimeCostumeOption,
} from "../lib/costume-options"

export type CostumeRoleData = {
  options: Record<CostumeSlot, RuntimeCostumeOption[]>
  defaults: CostumeRoleDefaults | null
  /** costume3dId → display name/color, sourced from the runtime registry. */
  nameById: Map<number, { name: string; colorName: string }>
}

const BROTLI_WASM_URL = new URL(
  "../vendor/haruki-3d-engine/assets/brotli_wasm_bg-NfWIZley.wasm",
  import.meta.url,
).href

/** For the headers and for each further piece of the body (up to 500 KB); then the other asset host gets its turn. */
const ROLE_DOCUMENT_TIMEOUT_MS = 20_000

async function decodeRuntimeDocument(url: string): Promise<unknown> {
  const [{ decodeRuntimeMessagePackBrotliDirect }, bytes] = await Promise.all([
    import("../vendor/haruki-3d-engine/runtimeMessagePackDecodeCore-BptdOkvu.js"),
    fetchWithTimeout(url, { timeoutMs: ROLE_DOCUMENT_TIMEOUT_MS }, (response, restartLimit) => {
      if (!response.ok) {
        throw new Error(`HTTP ${response.status} for ${url}`)
      }
      return readWhileArriving(response, restartLimit)
    }),
  ])

  return decodeRuntimeMessagePackBrotliDirect(bytes, BROTLI_WASM_URL)
}

const roleDataCache = new Map<string, Promise<CostumeRoleData>>()

function fetchCostumeRoleData(
  baseUrl: string,
  characterId: number,
  unit: string,
): Promise<CostumeRoleData> {
  const cacheKey = `${baseUrl}|${characterId}:${unit}`
  const cached = roleDataCache.get(cacheKey)
  if (cached) {
    return cached
  }

  const roleBase = `${baseUrl}parts/by-role/${characterId}/${unit}/`
  const request = (async (): Promise<CostumeRoleData> => {
    const [registry, catalog] = await Promise.all([
      decodeRuntimeDocument(`${roleBase}part-registry.msgpack.br`),
      decodeRuntimeDocument(`${roleBase}runtime-role-catalog.msgpack.br`),
    ])
    return {
      options: {
        body: listRuntimeCostumeOptions(registry, characterId, "body"),
        hair: listRuntimeCostumeOptions(registry, characterId, "hair"),
        head: listRuntimeCostumeOptions(registry, characterId, "head"),
      },
      defaults: resolveRoleDefaults(catalog, characterId, unit),
      nameById: buildRuntimeCostumeNameMap(registry, characterId),
    }
  })()
  request.catch(() => {
    // Failed fetches must not be cached, or the role stays broken until reload.
    roleDataCache.delete(cacheKey)
  })
  roleDataCache.set(cacheKey, request)
  return request
}

/**
 * Loads the selectable costume parts and stock defaults of one
 * `<characterId>:<unit>` role from the deployed 3D runtime packages.
 */
export function useCostumeRoleData(
  region: Ref<SekaiRegion>,
  preference: Ref<SekaiAssetEndpointPreference>,
  characterId: Ref<number | null>,
  unit: Ref<string | null>,
) {
  const data = shallowRef<CostumeRoleData | null>(null)
  const loading = ref(false)
  const error = ref<string | null>(null)

  let loadToken = 0
  // After a load succeeded on the fallback host, later loads start there
  // (until the region or the asset route changes).
  let onFallback = false

  async function load() {
    const targetCharacterId = characterId.value
    const targetUnit = unit.value
    const token = ++loadToken
    if (targetCharacterId == null || targetUnit == null) {
      data.value = null
      loading.value = false
      error.value = null
      return
    }

    loading.value = true
    error.value = null
    try {
      const primary = resolvePjsk3dRuntimeBaseUrl(region.value, preference.value)
      const fallback = resolvePjsk3dRuntimeFallbackBaseUrl(region.value, preference.value)
      const { value: result, usedFallback } = await loadWithAssetFallback(
        onFallback && fallback ? fallback : primary,
        onFallback ? null : fallback,
        (baseUrl) => fetchCostumeRoleData(baseUrl, targetCharacterId, targetUnit),
      )
      if (usedFallback) {
        onFallback = true
      }
      if (token !== loadToken) {
        return
      }

      data.value = result
    } catch (loadError) {
      if (token === loadToken) {
        data.value = null
        error.value = describeErrorCause(loadError)
      }
    } finally {
      if (token === loadToken) {
        loading.value = false
      }
    }
  }

  watch(
    () => [region.value, preference.value] as const,
    () => {
      onFallback = false
    },
    { flush: "sync" },
  )

  watch(
    () => [region.value, preference.value, characterId.value, unit.value] as const,
    () => {
      void load()
    },
    { immediate: true },
  )

  return { data, loading, error, reload: load }
}
