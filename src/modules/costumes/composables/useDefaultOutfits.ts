import { computed, onScopeDispose, shallowRef, watch, type Ref } from "vue"
import type { SekaiRegion } from "@/types"
import type { CostumeContentLease } from "../lib/costume-content"
import { RecentPromises } from "../lib/recent-promises"
import type { HarukiCostumeShopContent, HarukiDefaultOutfit } from "../vendor/haruki-3d-engine/haruki-3d-engine-costume-shop.js"
import { useCostumeContent } from "./useCostumeContent"

/** Every lender once. */
const KEPT_CHARACTERS = 32
/** Each lender's list needs its master rows (0.2 MB, 4 MB unpacked): a few at a time. */
const PARALLEL_LOADS = 3
const outfitsByContent = new WeakMap<HarukiCostumeShopContent, RecentPromises<HarukiDefaultOutfit[]>>()

function fetchDefaultOutfits(lease: CostumeContentLease, characterId: number): Promise<HarukiDefaultOutfit[]> {
  return lease.read(({ engine, content }) => {
    const outfits = outfitsByContent.get(content) ?? new RecentPromises<HarukiDefaultOutfit[]>(KEPT_CHARACTERS)
    outfitsByContent.set(content, outfits)
    return outfits.get(String(characterId), () => engine.listDefaultOutfits(content, characterId))
  })
}

/**
 * The default outfits other characters lend (the experimental borrowed outfit): per character, its own unit first, each
 * unit's preset body and then its other default outfits (the second default outfits). Loaded in the given order while
 * `enabled`, each character's as it arrives; `loading` holds the characters still to come, one that failed is in
 * neither. Always the current region's.
 */
export function useDefaultOutfits(region: Ref<SekaiRegion>, characterIds: Ref<readonly number[]>, enabled: Ref<boolean>) {
  const { baseUrl, lease } = useCostumeContent(region)
  const state = shallowRef<{ baseUrl: string; outfits: ReadonlyMap<number, HarukiDefaultOutfit[]>; failed: ReadonlySet<number> }>({
    baseUrl: baseUrl.value,
    outfits: new Map(),
    failed: new Set(),
  })
  const current = computed(() => (state.value.baseUrl === baseUrl.value ? state.value : null))
  const outfits = computed<ReadonlyMap<number, HarukiDefaultOutfit[]>>(() => current.value?.outfits ?? new Map())
  const loading = computed<ReadonlySet<number>>(() => new Set(enabled.value
    ? characterIds.value.filter((id) => !outfits.value.has(id) && !current.value?.failed.has(id))
    : []))
  let loadToken = 0

  async function load() {
    const token = ++loadToken
    const url = baseUrl.value
    if (!enabled.value) {
      return
    }
    state.value = { baseUrl: url, outfits: outfits.value, failed: new Set() }
    const waiting = characterIds.value.filter((id) => !outfits.value.has(id))
    await Promise.all(Array.from({ length: PARALLEL_LOADS }, async () => {
      for (let id = waiting.shift(); id != null; id = waiting.shift()) {
        const list = await fetchDefaultOutfits(lease(), id).catch(() => null)
        if (token !== loadToken) {
          return
        }
        state.value = list
          ? { ...state.value, outfits: new Map(state.value.outfits).set(id, list) }
          : { ...state.value, failed: new Set(state.value.failed).add(id) }
      }
    }))
  }

  /** Loads the missing ones again; after an error from the mirror's current version. */
  function reload() {
    if (current.value != null && current.value.failed.size > 0) {
      lease().renew()
    }
    return load()
  }

  watch(() => [baseUrl.value, characterIds.value.join(","), enabled.value] as const, () => {
    void load()
  }, { immediate: true })
  onScopeDispose(() => {
    loadToken += 1
  })

  return { outfits, loading, reload }
}
