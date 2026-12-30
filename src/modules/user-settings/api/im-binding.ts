import {request} from "@/core/http/call-api"
import { buildUserApiPath } from "@/core/http/path"
import type {
    APIResponse,
    VerifyQQPayload,
    SocialPlatformInfo,
    SendQQMailVerificationPayload
} from "@/types";

export async function sendQQMailVerificationCode(userId: string, qq: string, challengeToken?: string): Promise<APIResponse<null>> {
    const payload: SendQQMailVerificationPayload = challengeToken ? {qq, challengeToken} : {qq}
    return await request<APIResponse<null>>(
        buildUserApiPath(userId, "social-platform", "send-qq-mail"),
        {
            method: "POST",
            data: payload
        }
    )
}

export async function verifyQQ(userId: string, qq: string, oneTimePassword: string): Promise<APIResponse<SocialPlatformInfo>> {
    const payload: VerifyQQPayload = {qq, oneTimePassword}
    return await request<APIResponse<SocialPlatformInfo>>(
        buildUserApiPath(userId, "social-platform", "verify-qq-mail"),
        {
            method: "POST",
            data: payload
        }
    )
}

/** Binds the QQ number of the account's own verified address; the backend knows both. */
export async function bindQQOfAccountEmail(userId: string): Promise<APIResponse<SocialPlatformInfo>> {
    return await request<APIResponse<SocialPlatformInfo>>(
        buildUserApiPath(userId, "social-platform", "verify-qq-mail"),
        {
            method: "POST",
            data: { useAccountEmail: true }
        }
    )
}

export async function clearSocialPlatformBinding(userId: string): Promise<APIResponse<null>> {
    return await request<APIResponse<null>>(
        buildUserApiPath(userId, "social-platform", "clear"),
        {
            method: "DELETE"
        }
    )
}
