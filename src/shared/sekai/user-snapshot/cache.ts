import type { SekaiRegion } from "@/types"
import { createIdbConnection, forEachRecord } from "@/lib/idb"
import { makeSuiteSubsetSignature } from "./api"
import { deleteAccountRecords, isRecordOf, ownedBy, type AccountRecord } from "./account-records"

const SUITE_SUBSET_STORE = "suiteSubsets"

const database = createIdbConnection({
  name: "haruki-sekai-user-snapshot",
  version: 1,
  upgrade: ({ db }) => {
    if (!db.objectStoreNames.contains(SUITE_SUBSET_STORE)) {
      db.createObjectStore(SUITE_SUBSET_STORE, { keyPath: "key" })
    }
  },
})

export type UserSuiteSubsetCacheKeyParams = {
  toolboxUserId: string | number
  server: SekaiRegion
  gameUserId: string | number
  keys: readonly string[]
}

export type UserSuiteSubsetCacheRecord = {
  key: string
  toolboxUserId: string
  server: SekaiRegion
  gameUserId: string
  signature: string
  uploadTime: number
  data: Record<string, unknown>
  updatedAt: number
}

export function makeUserSuiteSubsetCacheKey(params: UserSuiteSubsetCacheKeyParams): string {
  return [
    String(params.toolboxUserId).trim(),
    params.server,
    String(params.gameUserId).trim(),
    makeSuiteSubsetSignature(params.keys),
  ].join(":")
}

export async function readUserSuiteSubsetCache(
  params: UserSuiteSubsetCacheKeyParams,
): Promise<UserSuiteSubsetCacheRecord | null> {
  const record = await database.read<UserSuiteSubsetCacheRecord>(
    SUITE_SUBSET_STORE,
    makeUserSuiteSubsetCacheKey(params),
  )
  return record ?? null
}

export async function writeUserSuiteSubsetCache(
  params: UserSuiteSubsetCacheKeyParams,
  data: Record<string, unknown>,
  uploadTime: number,
): Promise<UserSuiteSubsetCacheRecord> {
  const record: UserSuiteSubsetCacheRecord = {
    key: makeUserSuiteSubsetCacheKey(params),
    toolboxUserId: String(params.toolboxUserId).trim(),
    server: params.server,
    gameUserId: String(params.gameUserId).trim(),
    signature: makeSuiteSubsetSignature(params.keys),
    uploadTime,
    data,
    updatedAt: Date.now(),
  }
  await database.write(SUITE_SUBSET_STORE, record)
  return record
}

export type UserSuiteCacheSummary = {
  updatedAt: number
  uploadTime: number
}

/**
 * Latest cached suite record for one account across every key-subset
 * signature. Cache records are keyed per requested subset, so an exact-key
 * read only sees the subset the caller itself fetches — status displays use
 * this scan instead, otherwise data cached by another page (e.g. the profile
 * page's snapshot subsets) reports as absent.
 */
export async function summarizeUserSuiteSubsetCache(
  params: Omit<UserSuiteSubsetCacheKeyParams, "keys">,
): Promise<UserSuiteCacheSummary | null> {
  return database.run(SUITE_SUBSET_STORE, "readonly", async (transaction) => {
    let latest: UserSuiteCacheSummary | null = null
    await forEachRecord(transaction.objectStore(SUITE_SUBSET_STORE), (value) => {
      const record = value as UserSuiteSubsetCacheRecord
      if (isRecordOf(record, params) && (latest == null || record.updatedAt > latest.updatedAt)) {
        latest = { updatedAt: record.updatedAt, uploadTime: record.uploadTime }
      }
    })
    return latest
  })
}

/** Deletes the cached data of one account, or of every account without an id. */
export async function clearUserSuiteSubsetCache(toolboxUserId?: string | number | null): Promise<void> {
  await deleteCachedRecords((record) => !toolboxUserId || ownedBy(record, toolboxUserId))
}

/** Deletes every cached subset of one player's suite. */
export async function deleteUserSuiteCacheOf(player: Omit<UserSuiteSubsetCacheKeyParams, "keys">): Promise<void> {
  await deleteCachedRecords((record) => isRecordOf(record, player))
}

/** Deletes what other accounts left in this browser, and what was last written before `updatedBefore`. */
export async function sweepUserSuiteSubsetCache(toolboxUserId: string, updatedBefore: number): Promise<void> {
  await deleteCachedRecords((record) => !ownedBy(record, toolboxUserId) || Number(record.updatedAt ?? 0) < updatedBefore)
}

async function deleteCachedRecords(matches: (record: AccountRecord) => boolean): Promise<void> {
  await deleteAccountRecords(database, [SUITE_SUBSET_STORE], matches)
}
