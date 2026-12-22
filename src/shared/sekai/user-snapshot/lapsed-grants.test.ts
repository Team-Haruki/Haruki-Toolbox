import { afterAll, afterEach, beforeAll, beforeEach, expect, test } from "bun:test"
import { AxiosError, type InternalAxiosRequestConfig } from "axios"
import { createPinia, setActivePinia } from "pinia"
import { effectScope, watch, type EffectScope } from "vue"
import { testIndexedDb } from "@/lib/idb-test-support"

const storage = {
  length: 0, clear: () => undefined, getItem: () => null, key: () => null,
  removeItem: () => undefined, setItem: () => undefined,
}
Object.defineProperty(globalThis, "localStorage", { value: storage, configurable: true })
Object.defineProperty(globalThis, "sessionStorage", { value: storage, configurable: true })

const { apiClient } = await import("@/core/http/call-api")
const { useUserStore } = await import("@/shared/stores/user")
const { ensureAccessibleGameAccountsLoaded, getAccessibleGameAccountsRef } = await import("./accessible-accounts")
const { summarizeUserSuiteSubsetCache, writeUserSuiteSubsetCache } = await import("./cache")
const { fetchGameProfileWithCache } = await import("./game-account-data")
const { readGameProfileCache, writeGameProfileCache } = await import("./game-profile-cache")
const { useGameAccountSelection, useUserSuite } = await import("./use-user-suite")

const adapterBefore = apiClient.defaults.adapter

const GRANTED = { server: "jp", gameUserId: "20", ownership: "granted", verified: true, isDefault: false, capabilities: { suite: {}, profile: {} } }
const granted = { toolboxUserId: "1", server: "jp", gameUserId: "20" } as const
const other = { toolboxUserId: "1", server: "jp", gameUserId: "21" } as const
const KEYS = ["userCards"] as const

/** What the backend says to a data read, and the accounts it lists. */
let dataAnswer: { status: number; data: unknown }
let listed: unknown[]
let listReads: number
let dataReads: number
let onDataRead: () => void
let scope: EffectScope

beforeAll(() => {
  testIndexedDb.install()
  apiClient.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
    const isList = config.url?.includes("accessible-game-accounts") ?? false
    if (isList) {
      listReads += 1
    } else {
      dataReads += 1
      onDataRead()
    }
    const answer = isList ? { status: 200, data: { updatedData: { accounts: listed } } } : dataAnswer
    const response = { ...answer, statusText: "", headers: {}, config }
    if (answer.status >= 400) {
      throw new AxiosError(`Request failed with status code ${answer.status}`, AxiosError.ERR_BAD_REQUEST, config, null, response)
    }
    return response
  }
})
afterAll(() => {
  testIndexedDb.remove()
  apiClient.defaults.adapter = adapterBefore
  ensureAccessibleGameAccountsLoaded(null)
})

beforeEach(async () => {
  setActivePinia(createPinia())
  signIn(useUserStore())
  ensureAccessibleGameAccountsLoaded(null)
  listed = [GRANTED]
  listReads = 0
  dataReads = 0
  onDataRead = () => undefined
  scope = effectScope()
  dataAnswer = { status: 404, data: { status: 404, message: "binding not found" } }
  await writeUserSuiteSubsetCache({ ...granted, keys: KEYS }, { userCards: [{ cardId: 1 }] }, 100)
  await writeUserSuiteSubsetCache({ ...other, keys: KEYS }, { userCards: [] }, 100)
})

afterEach(() => scope.stop())

/** Signed in with a synced record: only then do pages use the account. */
function signIn(user: ReturnType<typeof useUserStore>) {
  user.setUser({ userId: "1", gameAccountBindings: [] })
  user.setSessionStatus("signed-in")
  user.setSettingsSyncState("synced")
}

async function until(condition: () => boolean) {
  for (let turn = 0; turn < 200 && !condition(); turn += 1) {
    await new Promise((resolve) => setTimeout(resolve, 1))
  }
  expect(condition()).toBe(true)
}

/** Time enough for reads that answer at once and what follows from them. */
const settle = () => new Promise((resolve) => setTimeout(resolve, 30))

test("a grant taken back mid-session clears the cached copy that is on screen", async () => {
  // What refuses the read also takes the account off the list.
  onDataRead = () => {
    listed = []
  }
  const shown: unknown[] = []
  const { suite, accounts } = scope.run(() => {
    const selection = useGameAccountSelection({ capability: "suite" })
    const suite = useUserSuite(KEYS, selection.selectedAccount)
    watch(suite.data, (value) => shown.push(value), { flush: "sync" })
    return { suite, accounts: selection.accounts }
  })!
  await until(() => dataReads > 0 && suite.status.value === "idle" && accounts.value.length === 0)

  expect(shown).toEqual([{ userCards: [{ cardId: 1 }] }, null])
  expect(listReads).toBe(2)
  expect(await summarizeUserSuiteSubsetCache(granted)).toBeNull()
  expect((await summarizeUserSuiteSubsetCache(other))?.uploadTime).toBe(100)
})

test("an account that stays listed is not read and listed over and over", async () => {
  const suite = scope.run(() => useUserSuite(KEYS, useGameAccountSelection({ capability: "suite" }).selectedAccount))!
  await until(() => suite.status.value === "error")
  await settle()
  expect({ dataReads, listReads }).toEqual({ dataReads: 1, listReads: 2 })

  // Trying again by hand reads the data again; the list has already said what it says.
  await suite.reload()
  await settle()
  expect({ dataReads, listReads }).toEqual({ dataReads: 2, listReads: 2 })
  expect(suite.status.value).toBe("error")
  expect(suite.data.value).toBeNull()
})

test("an own account is read again once it is verified", async () => {
  const user = useUserStore()
  const bind = (verified: boolean) =>
    user.setUser({ userId: "1", gameAccountBindings: [{ server: "jp", userId: "30", verified }] })
  bind(false)
  const suite = scope.run(() => useUserSuite(KEYS, useGameAccountSelection().selectedAccount))!
  await until(() => suite.status.value === "error")
  dataAnswer = { status: 200, data: { userCards: [] } }
  bind(true)
  await until(() => suite.status.value === "ready")
  expect(suite.data.value).toEqual({ userCards: [] })
})

test("the list is asked for again only while it says something new about the account", async () => {
  ensureAccessibleGameAccountsLoaded("1")
  await until(() => getAccessibleGameAccountsRef().value != null)
  listed = [{ ...GRANTED, capabilities: { profile: {} } }]
  const listReadsAfterRefusal: number[] = []
  for (let read = 0; read < 3; read += 1) {
    await expect(fetchGameProfileWithCache(granted, { strategy: "refresh" })).rejects.toThrow("404")
    await settle()
    listReadsAfterRefusal.push(listReads)
  }
  expect(listReadsAfterRefusal).toEqual([2, 3, 3])
})

for (const answer of [
  { status: 400, data: { message: "bad request" } },
  // From something in front of the backend, which itself says 404.
  { status: 403, data: "<html>403 Forbidden</html>" },
]) {
  test(`another failure (${answer.status}) keeps the cached copy on screen`, async () => {
    dataAnswer = answer
    const suite = scope.run(() => useUserSuite(KEYS, useGameAccountSelection({ capability: "suite" }).selectedAccount))!
    await until(() => suite.data.value != null)
    await settle()

    expect(suite.status.value).toBe("ready")
    expect(suite.data.value).toEqual({ userCards: [{ cardId: 1 }] })
    expect({ dataReads, listReads }).toEqual({ dataReads: 1, listReads: 1 })
    expect((await summarizeUserSuiteSubsetCache(granted))?.uploadTime).toBe(100)
  })
}

test("a refused profile read deletes the cached profile", async () => {
  ensureAccessibleGameAccountsLoaded("1")
  await until(() => getAccessibleGameAccountsRef().value != null)
  await writeGameProfileCache(granted, {} as Parameters<typeof writeGameProfileCache>[1])

  await expect(fetchGameProfileWithCache(granted, { strategy: "refresh" })).rejects.toThrow("404")
  expect(await readGameProfileCache(granted)).toBeNull()
  expect(listReads).toBe(2)
})
