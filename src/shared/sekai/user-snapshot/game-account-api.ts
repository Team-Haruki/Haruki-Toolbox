import { buildUserApiPath } from "@/core/http/path"
import { request } from "@/core/http/call-api"
import type { SekaiRegion } from "@/types"

/**
 * The upload the deck engine reads. Every deck mode, MySekai included, runs
 * on the account data (Suite) upload alone; see `DECK_ENGINE_SUITE_KEYS`.
 */
export type GameAccountDataMode = "suite"
export type GameAccountDataType = "suite" | "mysekai" | "profile"

export type GameAccountDataParams = {
  toolboxUserId: string | number
  server: SekaiRegion
  gameUserId: string | number
  mode: GameAccountDataMode
}

export type FetchGameAccountDataParams = {
  toolboxUserId: string | number
  server: SekaiRegion
  gameUserId: string | number
  dataType: GameAccountDataType
  cacheBust?: boolean
}

export type GameAccountDataResponse = {
  server: SekaiRegion
  gameUserId: string
  mode: GameAccountDataMode
  userData: Record<string, unknown>
}

export type GetUserProfileResponse = Record<string, unknown> & {
  user?: Record<string, unknown>
  userProfile?: Record<string, unknown>
  userDeck?: Record<string, unknown>
  userCards?: unknown[]
  userCharacters?: unknown[]
  userChallengeLiveSoloResult?: Record<string, unknown>
  userChallengeLiveSoloStages?: unknown[]
  userMusicDifficultyClearCount?: unknown[]
  userCustomProfileCards?: unknown[]
  userProfileHonors?: unknown[]
  userHonors?: unknown[]
  userBondsHonors?: unknown[]
  userStoryFavorites?: unknown[]
  userConfig?: Record<string, unknown>
  userMultiLiveTopScoreCount?: Record<string, unknown>
  totalPower?: Record<string, unknown>
  userHonorMissions?: unknown[]
  isMysekaiOwnerAcceptVisit?: boolean
}

export function fetchGameAccountData<T = unknown>(
  params: FetchGameAccountDataParams,
): Promise<T> {
  return request<T>(
    buildUserApiPath(
      params.toolboxUserId,
      "game-account",
      params.server,
      params.gameUserId,
      params.dataType,
    ),
    {
      params: params.cacheBust ? { t: Date.now() } : {},
    },
  )
}

export async function getUserProfile(
  params: Omit<FetchGameAccountDataParams, "dataType" | "key">,
): Promise<GetUserProfileResponse> {
  const response = await fetchGameAccountData({
    ...params,
    dataType: "profile",
    cacheBust: true,
  })
  return unwrapUserProfileResponse(response)
}

export function unwrapUserProfileResponse(value: unknown): GetUserProfileResponse {
  if (!isRecord(value)) {
    throw new Error("invalid user profile response")
  }

  const wrappedData = value.updatedData
  if (isRecord(wrappedData)) {
    return wrappedData as GetUserProfileResponse
  }

  return value as GetUserProfileResponse
}

export function unwrapGameAccountDataResponse(value: unknown): Record<string, unknown> {
  const data = unwrapGameAccountDataValue(value)
  if (!data) {
    throw new Error("invalid game account data response")
  }

  return data
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

function unwrapGameAccountDataValue(value: unknown): Record<string, unknown> | null {
  if (Array.isArray(value)) {
    return unwrapGameAccountDataValue(value[0])
  }

  if (!isRecord(value)) {
    return null
  }

  if (isLikelyGameAccountData(value)) {
    return value
  }

  for (const key of ["updatedData", "data", "payload", "result", "body"]) {
    if (key in value) {
      const unwrappedData = unwrapGameAccountDataValue(value[key])
      if (unwrappedData) {
        return unwrappedData
      }
    }
  }

  return value
}

function isLikelyGameAccountData(value: Record<string, unknown>): boolean {
  return (
    Array.isArray(value.userCards)
    || Array.isArray(value.userCharacters)
    || Array.isArray(value.userDecks)
    || isRecord(value.userGamedata)
    || isRecord(value.userMysekaiGamedata)
  )
}
