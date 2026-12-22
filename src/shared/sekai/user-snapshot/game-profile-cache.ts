import type { SekaiRegion } from "@/types"
import { createIdbConnection } from "@/lib/idb"
import { deleteAccountRecords, isRecordOf, ownedBy, type AccountRecord } from "./account-records"
import type {
  GameAccountDataMode,
  GetUserProfileResponse,
} from "./game-account-api"

const USER_DATA_STORE = "gameAccountData"
const LEGACY_SUITE_USER_DATA_STORE = "suiteUserData"

const database = createIdbConnection({
  // Named after the deck page it was first written for; renaming it would strand the records.
  name: "haruki-deck-recommend-user-data",
  version: 3,
  upgrade: (transaction) => {
    if (!transaction.db.objectStoreNames.contains(USER_DATA_STORE)) {
      transaction.db.createObjectStore(USER_DATA_STORE, { keyPath: "key" })
      return
    }

    // Suite user data moved to the shared user snapshot cache; drop orphaned "suite:*" records.
    transaction.objectStore(USER_DATA_STORE).delete(IDBKeyRange.bound("suite:", "suite;", false, true))
  },
})

export type GameAccountDataKeyParams = {
  toolboxUserId: string | number
  server: SekaiRegion
  gameUserId: string | number
  mode: GameAccountDataMode
}

export type GameProfileCacheKeyParams = {
  toolboxUserId: string | number
  server: SekaiRegion
  gameUserId: string | number
}

export type GameProfileCacheRecord = {
  key: string
  toolboxUserId: string
  server: SekaiRegion
  gameUserId: string
  data: GetUserProfileResponse
  updatedAt: number
}

export function makeGameAccountDataKey(params: GameAccountDataKeyParams): string {
  return [
    params.mode,
    String(params.toolboxUserId).trim(),
    params.server,
    String(params.gameUserId).trim(),
  ].join(":")
}

export function makeGameProfileCacheKey(params: GameProfileCacheKeyParams): string {
  return [
    "profile",
    String(params.toolboxUserId).trim(),
    params.server,
    String(params.gameUserId).trim(),
  ].join(":")
}

export async function readGameProfileCache(
  params: GameProfileCacheKeyParams,
): Promise<GameProfileCacheRecord | null> {
  const record = await database.read<GameProfileCacheRecord>(
    USER_DATA_STORE,
    makeGameProfileCacheKey(params),
  )
  return record ?? null
}

export async function writeGameProfileCache(
  params: GameProfileCacheKeyParams,
  data: GetUserProfileResponse,
): Promise<GameProfileCacheRecord> {
  const record: GameProfileCacheRecord = {
    key: makeGameProfileCacheKey(params),
    toolboxUserId: String(params.toolboxUserId).trim(),
    server: params.server,
    gameUserId: String(params.gameUserId).trim(),
    data,
    updatedAt: Date.now(),
  }
  await database.write(USER_DATA_STORE, record)
  return record
}

/** Deletes the cached data of one account, or of every account without an id. */
export async function clearGameProfileCache(toolboxUserId?: string | number | null): Promise<void> {
  await deleteCachedRecords((record) => !toolboxUserId || ownedBy(record, toolboxUserId))
}

/** Deletes the cached profile of one player. */
export async function deleteGameProfileCacheOf(player: GameProfileCacheKeyParams): Promise<void> {
  await deleteCachedRecords((record) => isRecordOf(record, player))
}

/** Deletes what other accounts left in this browser, and what was last written before `updatedBefore`. */
export async function sweepGameProfileCache(toolboxUserId: string, updatedBefore: number): Promise<void> {
  await deleteCachedRecords((record) => !ownedBy(record, toolboxUserId) || Number(record.updatedAt ?? 0) < updatedBefore)
}

async function deleteCachedRecords(matches: (record: AccountRecord) => boolean): Promise<void> {
  const { objectStoreNames } = await database.open()
  const stores = [USER_DATA_STORE, LEGACY_SUITE_USER_DATA_STORE].filter((store) => objectStoreNames.contains(store))
  await deleteAccountRecords(database, stores, matches)
}
