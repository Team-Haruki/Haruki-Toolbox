import { afterAll, beforeAll, expect, test } from "bun:test"
import { IDBFactory, IDBKeyRange } from "fake-indexeddb"
import { readUserSuiteSubsetCache, summarizeUserSuiteSubsetCache, sweepUserSuiteSubsetCache, writeUserSuiteSubsetCache } from "./cache"
import { clearGameProfileCache, readGameProfileCache, writeGameProfileCache } from "./game-profile-cache"
import type { GetUserProfileResponse } from "./game-account-api"

const before = { indexedDB: globalThis.indexedDB, IDBKeyRange: globalThis.IDBKeyRange }
beforeAll(async () => {
  Object.assign(globalThis, { indexedDB: new IDBFactory(), IDBKeyRange })
  await seedVersionTwo()
})
afterAll(() => {
  Object.assign(globalThis, before)
})

/** The profile database as version 2 left it: suite records in both stores. */
function seedVersionTwo(): Promise<void> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("haruki-deck-recommend-user-data", 2)
    request.onupgradeneeded = () => {
      request.result.createObjectStore("gameAccountData", { keyPath: "key" }).put({ key: "suite:1:jp:10" })
      request.result.createObjectStore("suiteUserData", { keyPath: "key" }).put({ key: "old", toolboxUserId: "1" })
    }
    request.onerror = () => reject(request.error)
    request.onsuccess = () => {
      request.result.close()
      resolve()
    }
  })
}

const PROFILE = { user: { name: "Kanade" } } as unknown as GetUserProfileResponse
const mine = { toolboxUserId: "1", server: "jp", gameUserId: "10" } as const
const theirs = { toolboxUserId: "2", server: "jp", gameUserId: "20" } as const

test("profiles survive the upgrade path and are cleared per owner", async () => {
  await writeGameProfileCache(mine, PROFILE)
  await writeGameProfileCache(theirs, PROFILE)
  expect((await readGameProfileCache(mine))?.data).toEqual(PROFILE)

  await clearGameProfileCache("1")
  expect(await readGameProfileCache(mine)).toBeNull()
  expect((await readGameProfileCache(theirs))?.toolboxUserId).toBe("2")
})

test("suites are summarised over every subset and swept by owner and age", async () => {
  await writeUserSuiteSubsetCache({ ...mine, keys: ["userCards"] }, { userCards: [] }, 100)
  await writeUserSuiteSubsetCache({ ...theirs, keys: ["userCards"] }, { userCards: [] }, 300)
  expect((await summarizeUserSuiteSubsetCache(mine))?.uploadTime).toBe(100)

  await sweepUserSuiteSubsetCache("1", 0)
  expect(await readUserSuiteSubsetCache({ ...theirs, keys: ["userCards"] })).toBeNull()
  expect((await readUserSuiteSubsetCache({ ...mine, keys: ["userCards"] }))?.uploadTime).toBe(100)
  await sweepUserSuiteSubsetCache("1", Date.now() + 1000)
  expect(await summarizeUserSuiteSubsetCache(mine)).toBeNull()
})
