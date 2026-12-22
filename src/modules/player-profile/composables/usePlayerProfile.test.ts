import { afterAll, beforeAll, expect, test } from "bun:test"
import { AxiosError, type InternalAxiosRequestConfig } from "axios"
import { createPinia, setActivePinia } from "pinia"
import { effectScope } from "vue"

const storage = {
  length: 0, clear: () => undefined, getItem: () => null, key: () => null,
  removeItem: () => undefined, setItem: () => undefined,
}
Object.defineProperty(globalThis, "localStorage", { value: storage, configurable: true })
Object.defineProperty(globalThis, "sessionStorage", { value: storage, configurable: true })

const { apiClient } = await import("@/core/http/call-api")
const { ensureAccessibleGameAccountsLoaded } = await import("@/shared/sekai/user-snapshot/accessible-accounts")
const { useUserStore } = await import("@/shared/stores/user")
const { usePlayerProfile } = await import("./usePlayerProfile")

const GRANTED = { server: "jp", gameUserId: "20", ownership: "granted", verified: true, isDefault: false, capabilities: { profile: {} } }
const adapterBefore = apiClient.defaults.adapter
const workerBefore = globalThis.Worker
const reads = { list: 0, profile: 0 }

beforeAll(() => {
  // No master data: its worker would ask the real servers.
  Object.assign(globalThis, { Worker: undefined })
  apiClient.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
    if (config.url?.includes("accessible-game-accounts")) {
      reads.list += 1
      return { status: 200, data: { updatedData: { accounts: [GRANTED] } }, statusText: "", headers: {}, config }
    }
    reads.profile += 1
    throw new AxiosError("Request failed with status code 404", AxiosError.ERR_BAD_REQUEST, config, null, {
      status: 404, data: { status: 404, message: "binding not found" }, statusText: "", headers: {}, config,
    })
  }
})
afterAll(() => {
  Object.assign(globalThis, { Worker: workerBefore })
  apiClient.defaults.adapter = adapterBefore
  ensureAccessibleGameAccountsLoaded(null)
})

test("a refused profile that stays listed is read once, not whenever the account list comes back", async () => {
  setActivePinia(createPinia())
  const user = useUserStore()
  user.setUser({ userId: "1", gameAccountBindings: [] })
  user.setSessionStatus("signed-in")
  user.setSettingsSyncState("synced")
  const scope = effectScope()
  const profile = scope.run(() => usePlayerProfile())!
  await Bun.sleep(100)
  scope.stop()

  expect(profile.profileStatus.value).toBe("error")
  expect(reads).toEqual({ list: 2, profile: 1 })
})
