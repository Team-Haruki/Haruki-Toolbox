import { request } from "@/core/http/call-api"
import { buildUserApiPath } from "@/core/http/path"
import type {
    SekaiRegion,
    APIResponse,
    GameBindingSwitches,
    UpdateGameAccountBindingPayload,
    GameAccountBindingsUpdatedData,
    GenerateGameAccountCodeResponse
} from "@/types"
import { getApiErrorMessage } from "@/lib/error-utils"
import { isAxiosError, type AxiosRequestConfig } from "axios"

/** True when an update was refused because the switches it expected are no longer the stored ones. */
export function isBindingConflict(error: unknown): boolean {
    return isAxiosError(error) && error.response?.status === 409 && getApiErrorMessage(error.response.data)?.trim() === "binding settings changed"
}

const gameAccountPath = (userId: string, server: SekaiRegion, gameUserId: string) =>
    buildUserApiPath(userId, "game-account", server, gameUserId)


export async function addGameAccount(
    server: SekaiRegion,
    gameUserId: string,
    userId: string,
    payload: GameBindingSwitches,
    axiosOptions?: AxiosRequestConfig
): Promise<APIResponse<GameAccountBindingsUpdatedData>> {
    return await request<APIResponse<GameAccountBindingsUpdatedData>>(
        gameAccountPath(userId, server, gameUserId),
        {
            method: "PUT",
            data: payload,
            ...axiosOptions
        }
    )
}

export async function updateGameAccount(
    server: SekaiRegion,
    gameUserId: string,
    userId: string,
    payload: UpdateGameAccountBindingPayload,
    axiosOptions?: AxiosRequestConfig
): Promise<APIResponse<GameAccountBindingsUpdatedData>> {
    return await request<APIResponse<GameAccountBindingsUpdatedData>>(
        gameAccountPath(userId, server, gameUserId),
        {
            method: "PATCH",
            data: payload,
            ...axiosOptions
        }
    )
}

export async function removeGameAccount(
    server: SekaiRegion,
    gameUserId: string,
    userId: string,
    axiosOptions?: AxiosRequestConfig
): Promise<APIResponse<GameAccountBindingsUpdatedData>> {
    return await request<APIResponse<GameAccountBindingsUpdatedData>>(
        gameAccountPath(userId, server, gameUserId),
        {
            method: "DELETE",
            ...axiosOptions
        }
    )
}

export async function generateGameAccountVerificationCode(
    server: SekaiRegion,
    gameUserId: string,
    userId: string,
    axiosOptions?: AxiosRequestConfig
): Promise<GenerateGameAccountCodeResponse> {
    return await request<GenerateGameAccountCodeResponse>(
        gameAccountPath(userId, server, gameUserId),
        {
            method: "POST",
            ...axiosOptions
        }
    )
}
