import { installStorageStubs } from "@/core/session/session-test-storage"
import { beforeEach, describe, expect, it } from "bun:test"
import { createPinia, setActivePinia } from "pinia"
import { DECK_RECOMMEND_SAVED_CONFIG_STORAGE_KEY, RANK_BORDER_STATE_STORAGE_KEY } from "@/lib/storage-keys"
import { useSettingsStore } from "@/shared/stores/settings"
import { accountDataStores, dropSavedField } from "./account-data-stores"

beforeEach(() => {
  setActivePinia(createPinia())
  installStorageStubs()
})

describe("account data stores", () => {
  it("forget the account and keep the rest of the saved page state", async () => {
    localStorage.setItem(DECK_RECOMMEND_SAVED_CONFIG_STORAGE_KEY, JSON.stringify({ version: 1, config: { selectedAccountKey: "jp:7", region: "jp" } }))
    localStorage.setItem(RANK_BORDER_STATE_STORAGE_KEY, JSON.stringify({ accountKey: "jp:7", region: "tw" }))
    localStorage.setItem("event-planner", "plans")
    useSettingsStore().setSelectedGameAccountKey("jp:7")
    useSettingsStore().setFollowedAccountRegion("tw")
    useSettingsStore().setSekaiCatalogRegion("en")

    await Promise.allSettled(accountDataStores.map(async (store) => store.clear()))

    expect(JSON.parse(localStorage.getItem(DECK_RECOMMEND_SAVED_CONFIG_STORAGE_KEY)!)).toEqual({ version: 1, config: { region: "jp" } })
    expect(JSON.parse(localStorage.getItem(RANK_BORDER_STATE_STORAGE_KEY)!)).toEqual({ region: "tw" })
    expect([useSettingsStore().selectedGameAccountKey, useSettingsStore().followedAccountRegion]).toEqual([null, null])
    // Not a copy of server data, and not the account's: these stay.
    expect(localStorage.getItem("event-planner")).toBe("plans")
    expect(useSettingsStore().sekaiCatalogRegion).toBe("en")
  })

  it("leaves a saved value alone that does not have the field", () => {
    for (const value of [null, "null", "[]", "{\"config\":null}", "{\"config\":{}}"]) {
      const writes: string[] = []
      dropSavedField({ getItem: () => value, setItem: (_key, next) => void writes.push(next) }, "key", "config", "selectedAccountKey")
      expect(writes).toEqual([])
    }
  })
})
