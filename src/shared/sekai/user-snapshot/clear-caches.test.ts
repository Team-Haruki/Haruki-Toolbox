import { afterAll, beforeEach, expect, mock, test } from "bun:test"

const storage = {
  length: 0, clear: () => undefined, getItem: () => null, key: () => null,
  removeItem: () => undefined, setItem: () => undefined,
}
Object.defineProperty(globalThis, "localStorage", { value: storage, configurable: true })
Object.defineProperty(globalThis, "sessionStorage", { value: storage, configurable: true })

// mock.module patches the real modules in place, so keep them to restore.
const suiteCache = { ...await import("./cache") }
const profileCache = { ...await import("./game-profile-cache") }
const clearSuites = mock<typeof suiteCache.clearUserSuiteSubsetCache>(async () => undefined)
const clearProfiles = mock<typeof profileCache.clearGameProfileCache>(async () => undefined)
mock.module("./cache", () => ({ ...suiteCache, clearUserSuiteSubsetCache: clearSuites }))
mock.module("./game-profile-cache", () => ({ ...profileCache, clearGameProfileCache: clearProfiles }))
afterAll(() => {
  mock.module("./cache", () => suiteCache)
  mock.module("./game-profile-cache", () => profileCache)
})

const { clearGameAccountCaches } = await import("./clear-caches")

beforeEach(() => {
  clearSuites.mockClear()
  clearProfiles.mockClear()
})

test("clears the suite and the profile cache of the user it was given", async () => {
  await clearGameAccountCaches("u-1")
  expect(clearSuites).toHaveBeenCalledWith("u-1")
  expect(clearProfiles).toHaveBeenCalledWith("u-1")
})

test("a cache that cannot be cleared does not keep the other, and is reported", async () => {
  const failure = new Error("IndexedDB is unavailable")
  clearProfiles.mockImplementationOnce(async () => { throw failure })
  await expect(clearGameAccountCaches("u-1")).rejects.toBe(failure)
  expect(clearSuites).toHaveBeenCalledTimes(1)
})
