import type {
    GameAccountBinding,
    MysekaiDataPrivacySettings,
    SekaiRegion,
    SuiteDataPrivacySettings,
} from "@/types/store"

export type UploadDataType = "suite" | "mysekai"
export type InheritServer = Extract<SekaiRegion, "jp" | "en">
export type GameAccountGrantDataType = "suite" | "mysekai" | "profile"
export type GameAccountGrantPermission = "read" | "write"

/** Every sharing switch of a binding. The backend turns off a switch that is left out, so both objects always travel whole. */
export interface GameBindingSwitches {
    suite: SuiteDataPrivacySettings
    mysekai: MysekaiDataPrivacySettings
}

export interface UpdateGameAccountBindingPayload extends GameBindingSwitches {
    /** The switches the person had on screen: a backend that knows it refuses the update when they changed since. */
    expected: GameBindingSwitches
    isDefault?: boolean
}

export type GameAccountBindingsUpdatedData = {
    gameAccountBindings: GameAccountBinding[]
}

export type GenerateGameAccountCodeResponse = {
    status: number
    message: string
    oneTimePassword?: string
    updatedData?: {
        oneTimePassword?: string
    }
}

export interface GameAccountDataGrant {
    id: number
    ownerUserId: string
    /** Display name of the granting user when the list payload carries it. */
    ownerUserName?: string
    granteeUserId: string
    /** Display name of the grantee when the list payload carries it. */
    granteeUserName?: string
    server: SekaiRegion
    gameUserId: string
    dataType: GameAccountGrantDataType
    /** Normalized, deduplicated, ordered read-before-write; legacy grants without the field are read-only. */
    permissions: GameAccountGrantPermission[]
    expiresAt: string
    createdAt: string
    updatedAt: string
}

export interface GameAccountDataGrantListResponse {
    generatedAt: string
    total: number
    items: GameAccountDataGrant[]
}

export interface GameAccountDataGrantMutationResponse {
    generatedAt: string
    grant: GameAccountDataGrant
}
