import "@/core/session/session-test-storage"
import { afterAll, beforeAll, beforeEach, describe, expect, it, spyOn } from "bun:test"
import { testIndexedDb } from "@/lib/idb-test-support"
import { makeUserSuiteSubsetCacheKey, writeUserSuiteSubsetCache } from "./cache"
import { clearGameAccountCaches, gameAccountCaches } from "./clear-caches"
import { makeGameProfileCacheKey, writeGameProfileCache } from "./game-profile-cache"

// The real caches, on a database in memory.
beforeAll(testIndexedDb.install)
afterAll(testIndexedDb.remove)

const account = { server: "jp", gameUserId: "7", keys: ["userCards"] } as const
/** The key of one user's record in every cache there is. */
const keysOf = (toolboxUserId: string) => [
  makeUserSuiteSubsetCacheKey({ toolboxUserId, ...account }),
  makeGameProfileCacheKey({ toolboxUserId, ...account }),
].sort()

async function store(toolboxUserId: string) {
  await writeUserSuiteSubsetCache({ toolboxUserId, ...account }, { userCards: [] }, 1)
  await writeGameProfileCache({ toolboxUserId, ...account }, {})
}

beforeEach(async () => {
  await clearGameAccountCaches()
  await store("u-1")
  await store("u-2")
})

describe("the caches of a user's game data", () => {
  it("are all cleared for one user, or for everybody", async () => {
    expect(await testIndexedDb.keys()).toEqual([...keysOf("u-1"), ...keysOf("u-2")].sort((a, b) => a.localeCompare(b)))
    await clearGameAccountCaches("u-1")
    expect(await testIndexedDb.keys()).toEqual(keysOf("u-2"))
    await clearGameAccountCaches()
    expect(await testIndexedDb.keys()).toEqual([])
  })

  it("are all swept of other users and of what is out of date", async () => {
    await Promise.all(gameAccountCaches.map((cache) => cache.keepOnly("u-1", 0)))
    expect(await testIndexedDb.keys()).toEqual(keysOf("u-1"))
    await Promise.all(gameAccountCaches.map((cache) => cache.keepOnly("u-1", Date.now() + 1)))
    expect(await testIndexedDb.keys()).toEqual([])
  })

  it("do not keep each other when one cannot be cleared, and the failure is reported", async () => {
    const failure = new Error("IndexedDB is unavailable")
    for (const broken of gameAccountCaches) {
      await store("u-1")
      const clear = spyOn(broken, "clear").mockRejectedValueOnce(failure)
      await expect(clearGameAccountCaches("u-1")).rejects.toBe(failure)
      expect((await testIndexedDb.keys()).filter((key) => keysOf("u-1").includes(key))).toHaveLength(1)
      clear.mockRestore()
    }
  })
})
