import type { PiniaPluginContext, StateTree } from "pinia"
import { asRecord } from "@/lib/record-utils"

declare module "pinia" {
  interface DefineStoreOptionsBase<S extends StateTree, Store> {
    /**
     * How this store takes what another tab saved, instead of replacing the
     * values that differ. Must leave the store alone when there is nothing new.
     */
    takeSaved?: (store: Store, saved: { readonly [Key in keyof S]?: unknown }) => void
  }
}

function readSaved(key: string): Record<string, unknown> | null {
  try {
    return asRecord(JSON.parse(localStorage.getItem(key) ?? "null"))
  } catch {
    return null
  }
}

/** Replaces each value as a whole: `$patch` and `$hydrate` merge objects, so what the other tab removed would stay. */
function replaceValues(store: PiniaPluginContext["store"], saved: Record<string, unknown>, keys: readonly string[]) {
  const state = store.$state
  const changed = keys.filter((key) => key in saved && JSON.stringify(saved[key]) !== JSON.stringify(state[key]))
  if (changed.length > 0) {
    store.$patch(() => {
      changed.forEach((key) => {
        state[key] = saved[key]
      })
    })
  }
}

/**
 * Pinia plugin that keeps the stores saved in `localStorage` the same in all
 * open tabs. Every write saves a whole store, so a tab that had not heard of
 * a change made elsewhere used to undo it with its next write.
 */
export function syncStoresAcrossTabs({ store, options }: PiniaPluginContext) {
  const { persist, takeSaved } = options
  if (typeof persist !== "object" || Array.isArray(persist) || persist.storage) {
    return
  }

  const keys = (persist.pick ?? []) as string[]
  window.addEventListener("storage", (event) => {
    if (event.key !== store.$id || event.storageArea !== localStorage) {
      return
    }
    // Not `event.newValue`: this tab may have written since, and two tabs
    // taking each other's older value would swap them for ever.
    const saved = readSaved(store.$id)
    if (!saved) {
      return
    }
    if (takeSaved) {
      takeSaved(store, saved)
      return
    }
    replaceValues(store, saved, keys)
    persist.afterHydrate?.({ store } as PiniaPluginContext)
  })
}
