import type { AccountDataStore } from "@/core/session/account-data"
import {
  clearDeckRecommendUserDataCache,
  sweepDeckRecommendUserDataCache,
} from "@/modules/deck-recommend/lib/user-data-cache"
import { asRecord } from "@/lib/record-utils"
import { DECK_RECOMMEND_SAVED_CONFIG_STORAGE_KEY, RANK_BORDER_STATE_STORAGE_KEY } from "@/lib/storage-keys"
import { useSettingsStore } from "@/shared/stores/settings"
import { clearUserSuiteSubsetCache, sweepUserSuiteSubsetCache } from "@/shared/sekai/user-snapshot/cache"

/** Drops one field of a saved JSON object and keeps the rest of the saved state. */
export function dropSavedField(
  storage: Pick<Storage, "getItem" | "setItem">,
  storageKey: string,
  ...path: [string, ...string[]]
) {
  const saved: unknown = JSON.parse(storage.getItem(storageKey) ?? "null")
  const field = path[path.length - 1]
  const owner = path.slice(0, -1).reduce<Record<string, unknown> | null>((value, key) => asRecord(value?.[key]), asRecord(saved))
  if (!owner || !(field in owner)) {
    return
  }
  delete owner[field]
  storage.setItem(storageKey, JSON.stringify(saved))
}

/**
 * Everything this browser keeps about an account outside the user store,
 * registered with the session layer by `main.ts`. Event-planner plans are
 * not here: they are the person's own work, not a copy of server data.
 */
export const accountDataStores: readonly AccountDataStore[] = [
  { clear: () => clearDeckRecommendUserDataCache(), keepOnly: sweepDeckRecommendUserDataCache },
  { clear: () => clearUserSuiteSubsetCache(), keepOnly: sweepUserSuiteSubsetCache },
  { clear: () => useSettingsStore().forgetAccount() },
  { clear: () => dropSavedField(localStorage, DECK_RECOMMEND_SAVED_CONFIG_STORAGE_KEY, "config", "selectedAccountKey") },
  { clear: () => dropSavedField(localStorage, RANK_BORDER_STATE_STORAGE_KEY, "accountKey") },
]
