import { currentSessionEpoch } from "@/core/session/local-session"
import { getMissingUploadDataType } from "./missing-data"
import { markUploadedDataAvailable, markUploadedDataMissing } from "./upload-availability"
import {
  getUserProfile,
  type GameAccountDataResponse,
  type GameAccountDataParams,
  type GetUserProfileResponse,
} from "./game-account-api"
import { fetchUserSuiteWithCache } from "./fetch"
import type { SekaiRegion } from "@/types/store"
import {
  deleteGameProfileCacheOf,
  makeGameAccountDataKey,
  readGameProfileCache,
  writeGameProfileCache,
  type GameProfileCacheRecord,
  type GameProfileCacheKeyParams,
} from "./game-profile-cache"
import { withLapsedGrantCleanup } from "./lapsed-grants"

export type GameAccountDataFetchResult = {
  data: GameAccountDataResponse
  cacheHit: boolean
  cacheable: boolean
  remoteUploadTime: number | null
  cacheUpdatedAt: number | null
}

export type GameAccountDataCacheStrategy = "prefer-cache" | "check-remote"
export type GameProfileCacheStrategy = "prefer-cache" | "refresh"

export type GameProfileFetchResult = {
  data: GetUserProfileResponse
  cacheHit: boolean
  cacheUpdatedAt: number | null
}

export type RefreshBoundAccountProfilesResult = {
  refreshed: number
  failed: number
}

export type RefreshBoundAccountSuitesResult = {
  missing: number
  refreshed: number
  updated: number
  failed: number
  total: number
}

export type RefreshBoundAccountSuitesProgress = {
  completed: number
  total: number
}

const userDataRequests = new Map<string, Promise<GameAccountDataFetchResult>>()
const profileRequests = new Map<string, Promise<GameProfileFetchResult>>()

/**
 * Everything a deck run reads from a player, for every mode. The answer holds
 * no other key: a table that a run starts to read has to be named here. The
 * MySekai mode's inputs are Suite tables too: the canvas, fixture-character and
 * gate bonuses below come from the account data (Suite) upload, and the engine
 * reads nothing from the MySekai upload, so that upload is never required.
 */
export const DECK_ENGINE_SUITE_KEYS = [
  "userAreas",
  "userCards",
  // The high scores a challenge result is compared with.
  "userChallengeLiveSoloResults",
  "userCharacters",
  // The current team when the live one cannot be read.
  "userDecks",
  "userGamedata",
  "userHonors",
  // MySekai canvas/fixture/gate bonuses feed the engine's power calculation;
  // without them every deck reports 0 fixture/gate bonus power.
  "userMysekaiCanvases",
  "userMysekaiFixtureGameCharacterPerformanceBonuses",
  "userMysekaiGates",
] as const

export type GameAccountDataDependencies = {
  fetchSuite: typeof fetchUserSuiteWithCache
}

const defaultDependencies: GameAccountDataDependencies = {
  fetchSuite: fetchUserSuiteWithCache,
}

export async function fetchGameAccountDataWithCache(
  params: GameAccountDataParams,
  options: { strategy?: GameAccountDataCacheStrategy } = {},
): Promise<GameAccountDataFetchResult> {
  // Every fetch (the deck page, the home data panel's refresh, the session
  // prefetch) keeps the "no data uploaded" flag current for this account.
  try {
    const result = await fetchSharedGameAccountData(params, options.strategy ?? "check-remote")
    markUploadedDataAvailable(params.server, params.gameUserId, params.mode)
    return result
  } catch (error) {
    if (getMissingUploadDataType(error)) {
      markUploadedDataMissing(params.server, params.gameUserId, params.mode)
    }
    throw error
  }
}

export async function fetchGameProfileWithCache(
  params: GameProfileCacheKeyParams,
  options: { strategy?: GameProfileCacheStrategy } = {},
): Promise<GameProfileFetchResult> {
  const strategy = options.strategy ?? "prefer-cache"
  const cacheKey = `${strategy}:profile:${makeProfileRequestKey(params)}`
  const runningRequest = profileRequests.get(cacheKey)
  if (runningRequest) {
    return runningRequest
  }

  const request = withLapsedGrantCleanup(
    params,
    () => deleteGameProfileCacheOf(params),
    () => fetchCachedGameProfile(params, strategy),
  ).finally(() => {
    profileRequests.delete(cacheKey)
  })
  profileRequests.set(cacheKey, request)
  return request
}

export async function refreshBoundAccountProfiles(input: {
  toolboxUserId: string | number
  accounts: readonly { server: SekaiRegion; userId: string | number }[]
}): Promise<RefreshBoundAccountProfilesResult> {
  const uniqueAccounts = dedupeProfileAccounts(input.accounts)
  const results = await Promise.allSettled(uniqueAccounts.map((account) =>
    fetchGameProfileWithCache({
      toolboxUserId: input.toolboxUserId,
      server: account.server,
      gameUserId: account.userId,
    }, { strategy: "refresh" }),
  ))
  return results.reduce<RefreshBoundAccountProfilesResult>((acc, result) => {
    if (result.status === "fulfilled") {
      acc.refreshed += 1
    } else {
      acc.failed += 1
    }
    return acc
  }, { refreshed: 0, failed: 0 })
}

export async function refreshBoundAccountSuites(input: {
  toolboxUserId: string | number
  accounts: readonly { server: SekaiRegion; userId: string | number }[]
  onProgress?: (progress: RefreshBoundAccountSuitesProgress) => void
}, fetchUserData: typeof fetchGameAccountDataWithCache = fetchGameAccountDataWithCache): Promise<RefreshBoundAccountSuitesResult> {
  const uniqueAccounts = dedupeProfileAccounts(input.accounts)
  const result: RefreshBoundAccountSuitesResult = {
    missing: 0,
    refreshed: 0,
    updated: 0,
    failed: 0,
    total: uniqueAccounts.length,
  }

  let completed = 0
  for (const account of uniqueAccounts) {
    try {
      const fetchResult = await fetchUserData({
        toolboxUserId: input.toolboxUserId,
        server: account.server,
        gameUserId: account.userId,
        mode: "suite",
      }, { strategy: "check-remote" })
      result.refreshed += 1
      if (!fetchResult.cacheHit) {
        result.updated += 1
      }
      markUploadedDataAvailable(account.server, account.userId, "suite")
    } catch (error) {
      if (getMissingUploadDataType(error)) {
        result.missing += 1
        markUploadedDataMissing(account.server, account.userId, "suite")
      } else {
        result.failed += 1
      }
    }
    completed += 1
    input.onProgress?.({ completed, total: result.total })
  }

  return result
}

async function fetchSharedGameAccountData(
  params: GameAccountDataParams,
  strategy: GameAccountDataCacheStrategy,
): Promise<GameAccountDataFetchResult> {
  const cacheKey = `${strategy}:${makeGameAccountDataKey(params)}`
  const runningRequest = userDataRequests.get(cacheKey)
  if (runningRequest) {
    return runningRequest
  }

  const request = fetchCachedGameAccountData(params, strategy).finally(() => {
    userDataRequests.delete(cacheKey)
  })
  userDataRequests.set(cacheKey, request)
  return request
}

async function fetchCachedGameProfile(
  params: GameProfileCacheKeyParams,
  strategy: GameProfileCacheStrategy,
): Promise<GameProfileFetchResult> {
  const sessionEpoch = currentSessionEpoch()
  const cachedRecord = await safeReadProfileCache(params)
  if (strategy === "prefer-cache" && cachedRecord) {
    return {
      data: cachedRecord.data,
      cacheHit: true,
      cacheUpdatedAt: cachedRecord.updatedAt,
    }
  }

  const data = await getUserProfile({
    toolboxUserId: params.toolboxUserId,
    server: params.server,
    gameUserId: params.gameUserId,
    cacheBust: true,
  })
  // Once the session is over its data was deleted; an answer still on its way must not put it back.
  const writtenRecord = sessionEpoch === currentSessionEpoch()
    ? await safeWriteProfileCache(params, data)
    : null
  return {
    data,
    cacheHit: false,
    cacheUpdatedAt: writtenRecord?.updatedAt ?? cachedRecord?.updatedAt ?? null,
  }
}

export async function fetchCachedGameAccountData(
  params: GameAccountDataParams,
  strategy: GameAccountDataCacheStrategy,
  dependencies: GameAccountDataDependencies = defaultDependencies,
): Promise<GameAccountDataFetchResult> {
  return fetchGameAccountDataFromSnapshot(params, strategy, dependencies)
}

async function fetchGameAccountDataFromSnapshot(
  params: GameAccountDataParams,
  strategy: GameAccountDataCacheStrategy,
  dependencies: GameAccountDataDependencies,
): Promise<GameAccountDataFetchResult> {
  const result = await dependencies.fetchSuite({
    toolboxUserId: params.toolboxUserId,
    server: params.server,
    gameUserId: params.gameUserId,
    keys: DECK_ENGINE_SUITE_KEYS,
  }, { strategy })
  const data: GameAccountDataResponse = {
    server: params.server,
    gameUserId: String(params.gameUserId),
    mode: "suite",
    userData: result.data,
  }
  return {
    data,
    cacheHit: result.cacheHit,
    cacheable: result.cacheable && isGameAccountDataComplete(data),
    remoteUploadTime: result.remoteUploadTime,
    cacheUpdatedAt: result.cacheUpdatedAt,
  }
}

async function safeReadProfileCache(
  params: GameProfileCacheKeyParams,
): Promise<GameProfileCacheRecord | null> {
  try {
    return await readGameProfileCache(params)
  } catch {
    return null
  }
}

export function isGameAccountDataComplete(value: GameAccountDataResponse): boolean {
  return isCompleteSuiteUserData(value.userData)
}

async function safeWriteProfileCache(
  params: GameProfileCacheKeyParams,
  data: GetUserProfileResponse,
): Promise<GameProfileCacheRecord | null> {
  try {
    return await writeGameProfileCache(params, data)
  } catch {
    return null
  }
}

function isCompleteSuiteUserData(value: unknown): boolean {
  if (!isRecord(value)) {
    return false
  }

  return (
    isRecord(value.userGamedata)
    && Array.isArray(value.userAreas)
    && Array.isArray(value.userCards)
    && Array.isArray(value.userCharacters)
    && Array.isArray(value.userHonors)
  )
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

function makeProfileRequestKey(params: GameProfileCacheKeyParams): string {
  return [
    String(params.toolboxUserId).trim(),
    params.server,
    String(params.gameUserId).trim(),
  ].join(":")
}

function dedupeProfileAccounts(
  accounts: readonly { server: SekaiRegion; userId: string | number }[],
): Array<{ server: SekaiRegion; userId: string | number }> {
  const seen = new Set<string>()
  const result: Array<{ server: SekaiRegion; userId: string | number }> = []
  for (const account of accounts) {
    const key = `${account.server}:${String(account.userId).trim()}`
    if (seen.has(key)) {
      continue
    }

    seen.add(key)
    result.push(account)
  }
  return result
}
