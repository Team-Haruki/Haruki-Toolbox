import { installStorageStubs } from "@/core/session/session-test-storage"
import { afterEach, beforeEach, describe, expect, it } from "bun:test"
import { createPinia, setActivePinia } from "pinia"
import { registerAccountData } from "@/core/session/account-data"
import { endSession } from "@/core/session/end-session"
import { FakeSessionServices, account, pendingReply } from "@/core/session/session-test-support"
import { DECK_RECOMMEND_SAVED_CONFIG_STORAGE_KEY, RANK_BORDER_STATE_STORAGE_KEY } from "@/lib/storage-keys"
import { fetchUserSuiteWithCache } from "@/shared/sekai/user-snapshot/fetch"
import { fetchGameProfileWithCache } from "@/shared/sekai/user-snapshot/game-account-data"
import { memoryIndexedDb } from "@/shared/sekai/user-snapshot/indexed-db-test-support"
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

describe("an answer that arrives after the session ended", () => {
  const player = { toolboxUserId: "user-1", server: "jp", gameUserId: "7" } as const
  const path = "/api/user/user-1/game-account/jp/7"
  const suite = account({ userCards: [], upload_time: 1_762_300_800 })
  const profile = account({ user: { userId: "7" } })
  let services: FakeSessionServices
  let unregister: Array<() => void>

  beforeEach(() => {
    memoryIndexedDb.install()
    services = new FakeSessionServices()
    services.install()
    // As main.ts does.
    unregister = accountDataStores.map(registerAccountData)
  })

  afterEach(() => {
    unregister.forEach((run) => run())
    services.restore()
    memoryIndexedDb.remove()
  })

  const load = () => Promise.all([
    fetchUserSuiteWithCache({ ...player, keys: ["userCards"] }),
    fetchGameProfileWithCache(player, { strategy: "refresh" }),
  ])

  it("does not put the deleted game data back", async () => {
    services.api.set(`${path}/suite`, suite)
    services.api.set(`${path}/profile`, profile)
    await load()
    expect(memoryIndexedDb.keys()).toHaveLength(2)

    const late = { suite: pendingReply(), profile: pendingReply() }
    services.api.set(`${path}/suite`, late.suite.reply)
    services.api.set(`${path}/profile`, late.profile.reply)
    const loading = load()
    while (services.count(`${path}/suite`) < 2 || services.count(`${path}/profile`) < 2) {
      await new Promise((resolve) => setTimeout(resolve, 1))
    }
    await endSession("expired")
    expect(memoryIndexedDb.keys()).toEqual([])

    late.suite.answer(suite)
    late.profile.answer(profile)
    // Whoever asked still gets the answer; it is only not kept.
    expect((await loading).map((result) => result.cacheHit)).toEqual([false, false])
    expect(memoryIndexedDb.keys()).toEqual([])
  })
})
