import { installStorageStubs } from "@/core/session/session-test-storage"
import { afterEach, beforeEach, describe, expect, it } from "bun:test"
import { createPinia, setActivePinia } from "pinia"
import { effectScope, type EffectScope } from "vue"
import { endSession } from "@/core/session/end-session"
import { FakeSessionServices, account, flushPromises } from "@/core/session/session-test-support"
import { useUserStore } from "@/shared/stores/user"
import { ensureAccessibleGameAccountsLoaded } from "./accessible-accounts"
import { useGameAccountSelection, useUserSuite } from "./use-user-suite"

const binding = (userId: string) => ({ server: "jp" as const, userId, verified: true })
const suitePath = (user: string, player: string) => `/api/user/${user}/game-account/jp/${player}/suite`
const accountsPath = (user: string) => `/api/user/${user}/accessible-game-accounts`

let services: FakeSessionServices
let scope: EffectScope

beforeEach(() => {
  setActivePinia(createPinia())
  installStorageStubs()
  ensureAccessibleGameAccountsLoaded(null)
  services = new FakeSessionServices()
  services.install()
  services.api.set(accountsPath("user-1"), account({ accounts: [] }))
  services.api.set(accountsPath("user-2"), account({ accounts: [] }))
  services.api.set(suitePath("user-2", "2"), account({ userCards: [], upload_time: 1_762_300_800 }))
  scope = effectScope()
})

afterEach(async () => {
  scope.stop()
  await endSession("unconfirmed")
  services.restore()
})

function openPage() {
  return scope.run(() => {
    const { accounts, selectedAccount } = useGameAccountSelection()
    return { accounts, suite: useUserSuite(["userCards"], selectedAccount) }
  })!
}

describe("a page with the data of a game account", () => {
  it("asks for nothing until it is known whether the cached account is still signed in", async () => {
    const userStore = useUserStore()
    userStore.setUser({ userId: "user-1", gameAccountBindings: [binding("1")] })
    userStore.setSessionStatus("checking")
    const page = openPage()
    await flushPromises()
    expect(services.calls).toEqual([])
    expect(page.accounts.value).toEqual([])
    // Not "idle": the page would say that no account is bound.
    expect(page.suite.status.value).toBe("loading")

    // Somebody else signed in meanwhile.
    userStore.replaceUser({ userId: "user-2", gameAccountBindings: [binding("2")] })
    userStore.setSettingsSyncState("synced")
    userStore.setSessionStatus("signed-in")
    await flushPromises()
    expect(page.accounts.value.map((option) => option.userId)).toEqual(["2"])
    expect(page.suite.status.value).toBe("ready")
    expect(services.calls.filter((path) => path.includes("user-1"))).toEqual([])
    expect(services.count(suitePath("user-2", "2"))).toBe(1)
  })

  it("has no account to wait for once the visitor is signed out", async () => {
    const userStore = useUserStore()
    userStore.setSessionStatus("checking")
    const page = openPage()
    userStore.clearUser()
    await flushPromises()
    expect(page.suite.status.value).toBe("idle")
  })

  it("works with the cached account when nobody can confirm it", async () => {
    const userStore = useUserStore()
    userStore.setUser({ userId: "user-2", gameAccountBindings: [binding("2")] })
    userStore.setSessionStatus("unknown")
    const page = openPage()
    await flushPromises()
    expect(page.suite.status.value).toBe("ready")
  })
})
