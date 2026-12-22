import { afterAll, beforeAll, beforeEach, expect, test } from "bun:test"
import { AxiosError, type InternalAxiosRequestConfig } from "axios"
import { IDBFactory, IDBKeyRange } from "fake-indexeddb"
import { createPinia, setActivePinia } from "pinia"
import { effectScope, watch } from "vue"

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

const before = { indexedDB: globalThis.indexedDB, IDBKeyRange: globalThis.IDBKeyRange }
const adapterBefore = apiClient.defaults.adapter

const GRANTED = { server: "jp", gameUserId: "20", ownership: "granted", verified: true, isDefault: false, capabilities: { suite: {}, profile: {} } }
const granted = { toolboxUserId: "1", server: "jp", gameUserId: "20" } as const
const other = { toolboxUserId: "1", server: "jp", gameUserId: "21" } as const
const KEYS = ["userCards"] as const

/** What the backend says to a data read, and the accounts it lists. */
let dataAnswer: { status: number; data: unknown }
let listed: unknown[]
let listReads: number

beforeAll(() => {
  Object.assign(globalThis, { indexedDB: new IDBFactory(), IDBKeyRange })
  apiClient.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
    const isList = config.url?.includes("accessible-game-accounts") ?? false
    if (isList) {
      listReads += 1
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
  Object.assign(globalThis, before)
  apiClient.defaults.adapter = adapterBefore
  ensureAccessibleGameAccountsLoaded(null)
})

beforeEach(async () => {
  setActivePinia(createPinia())
  useUserStore().setUser({ userId: "1", gameAccountBindings: [] })
  ensureAccessibleGameAccountsLoaded(null)
  listed = [GRANTED]
  listReads = 0
  dataAnswer = { status: 404, data: { status: 404, message: "binding not found" } }
  await writeUserSuiteSubsetCache({ ...granted, keys: KEYS }, { userCards: [{ cardId: 1 }] }, 100)
  await writeUserSuiteSubsetCache({ ...other, keys: KEYS }, { userCards: [] }, 100)
})

async function until(condition: () => boolean) {
  for (let turn = 0; turn < 200 && !condition(); turn += 1) {
    await new Promise((resolve) => setTimeout(resolve, 1))
  }
  expect(condition()).toBe(true)
}

test("a grant taken back mid-session clears the cached copy that is on screen", async () => {
  const scope = effectScope()
  const shown: unknown[] = []
  const { suite, accounts } = scope.run(() => {
    const selection = useGameAccountSelection({ capability: "suite" })
    const suite = useUserSuite(KEYS, selection.selectedAccount)
    watch(suite.data, (value) => shown.push(value), { flush: "sync" })
    return { suite, accounts: selection.accounts }
  })!
  await until(() => accounts.value.length === 1)
  listed = []
  await until(() => suite.status.value === "idle" && accounts.value.length === 0)
  scope.stop()

  expect(shown).toEqual([{ userCards: [{ cardId: 1 }] }, null])
  expect(listReads).toBe(2)
  expect(await summarizeUserSuiteSubsetCache(granted)).toBeNull()
  expect((await summarizeUserSuiteSubsetCache(other))?.uploadTime).toBe(100)
})

test("another failure keeps the cached copy on screen", async () => {
  dataAnswer = { status: 400, data: { message: "bad request" } }
  const scope = effectScope()
  const suite = scope.run(() => useUserSuite(KEYS, useGameAccountSelection({ capability: "suite" }).selectedAccount))!
  await until(() => suite.data.value != null)
  await new Promise((resolve) => setTimeout(resolve, 20))
  scope.stop()

  expect(suite.status.value).toBe("ready")
  expect(suite.data.value).toEqual({ userCards: [{ cardId: 1 }] })
  expect((await summarizeUserSuiteSubsetCache(granted))?.uploadTime).toBe(100)
})

test("a refused profile read deletes the cached profile", async () => {
  ensureAccessibleGameAccountsLoaded("1")
  await until(() => getAccessibleGameAccountsRef().value != null)
  await writeGameProfileCache(granted, {} as Parameters<typeof writeGameProfileCache>[1])

  await expect(fetchGameProfileWithCache(granted, { strategy: "refresh" })).rejects.toThrow("404")
  expect(await readGameProfileCache(granted)).toBeNull()
  expect(listReads).toBe(2)
})
