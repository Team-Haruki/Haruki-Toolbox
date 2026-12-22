import { request } from "@/core/http/call-api"
import { buildUserApiPath } from "@/core/http/path"
import type { APIResponse } from "@/types"
import type { AxiosRequestConfig } from "axios"

export type OAuthAuthorizationFlowType = "device" | "browser"

export interface OAuthAuthorization {
    /** Hydra consent session id; one client can hold several. Omitted by the backend when empty. */
    consentRequestId?: string
    clientId: string
    clientName: string
    clientType: string
    scopes: string[]
    createdAt: string
    /** How the grant was made; a backend without the device flow leaves it out (read as "browser"). */
    flowType?: OAuthAuthorizationFlowType | string
    /** The device's name for a device grant; "" for browser grants. */
    deviceLabel?: string
}

/** `updatedData` of a per-device revoke. */
export interface OAuthConsentRevokeResult {
    revoked: boolean
}

/** `updatedData.code` of a per-device revoke that found no such grant (404). */
export const AUTHORIZATION_NOT_FOUND = "authorization_not_found"
/** `updatedData.code` of a per-device revoke that Hydra refused (502). */
export const REVOKE_FAILED = "revoke_failed"

export async function listOAuthAuthorizations(
    toolboxUserId: string,
    options?: AxiosRequestConfig
): Promise<APIResponse<OAuthAuthorization[]>> {
    return await request<APIResponse<OAuthAuthorization[]>>(
        buildUserApiPath(toolboxUserId, "oauth2", "authorizations"),
        { method: "GET", ...options }
    )
}

export async function revokeOAuthAuthorization(
    toolboxUserId: string,
    clientId: string,
    options?: AxiosRequestConfig
): Promise<APIResponse<string>> {
    return await request<APIResponse<string>>(
        buildUserApiPath(toolboxUserId, "oauth2", "authorizations", clientId),
        { method: "DELETE", ...options }
    )
}

/**
 * Revokes one grant (one consent session) of a client, such as a single
 * device, and leaves the client's other grants alone.
 */
export async function revokeOAuthAuthorizationConsent(
    toolboxUserId: string,
    clientId: string,
    consentRequestId: string,
    options?: AxiosRequestConfig
): Promise<APIResponse<OAuthConsentRevokeResult>> {
    return await request<APIResponse<OAuthConsentRevokeResult>>(
        buildUserApiPath(toolboxUserId, "oauth2", "authorizations", clientId, "consents", consentRequestId),
        { method: "DELETE", ...options }
    )
}
