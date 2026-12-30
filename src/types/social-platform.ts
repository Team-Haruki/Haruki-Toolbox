import type { AuthorizeSocialPlatformInfo } from "@/types/store"

export type SocialPlatform = "qq" | "qqbot" | "discord" | "telegram"

export interface AddAuthorizeSocialPlatformAccountPayload {
    platform: SocialPlatform,
    userId: string,
    comment: string,
    allowFastVerification?: boolean
}

export type AuthorizeSocialPlatformUpdatedData = {
    authorizeSocialPlatformInfo: AuthorizeSocialPlatformInfo[]
}
