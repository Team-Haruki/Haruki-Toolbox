import { request } from "@/core/http/call-api"
import { normalizeExternalHttpUrl } from "@/lib/external-url"
import type { APIResponse } from "@/types"

// The requests Hydra sends the browser here with, `?login_challenge=`,
// `?consent_challenge=` and `?logout_challenge=`: each can be read and then
// answered once. Field names are Hydra's own; the backend passes them on.

export interface OAuthChallengeClient {
  client_id?: string
  client_name?: string
  /** "none" for a public client; left out by a backend that does not tell. */
  token_endpoint_auth_method?: string
}

interface OAuthChallengeBase {
  subject?: string
  /** The app's own authorize (or sign-out) request, with its query. */
  request_url?: string
  client?: OAuthChallengeClient | null
}

export interface OAuthLoginRequest extends OAuthChallengeBase {
  /** The accept checks when this session signed in; only sent by a backend that does. */
  fresh_login_required?: boolean
  /** Sessions with an earlier `authenticated_at` are refused (RFC 3339). */
  fresh_login_after?: string
}

export interface OAuthConsentRequest extends OAuthChallengeBase {
  /** Hydra needs no decision: accept without asking. */
  skip?: boolean
  requested_scope?: string[]
  requested_access_token_audience?: string[]
}

export type OAuthLogoutRequest = OAuthChallengeBase

export interface OAuthRequests {
  login: OAuthLoginRequest
  consent: OAuthConsentRequest
  logout: OAuthLogoutRequest
}

export type OAuthRequestKind = keyof OAuthRequests

export interface OAuthConsentGrant {
  grantScope: string[]
  grantAccessTokenAudience: string[]
}

function challengePath(kind: OAuthRequestKind, challenge: string, decision: "" | "/accept" | "/reject" = ""): string {
  const query = new URLSearchParams({ [`${kind}_challenge`]: challenge })
  return `/api/oauth2/${kind}${decision}?${query}`
}

export async function getOAuthRequest<K extends OAuthRequestKind>(kind: K, challenge: string): Promise<OAuthRequests[K] | null> {
  const response = await request<APIResponse<OAuthRequests[K]>>(challengePath(kind, challenge), { method: "GET" })
  return response.updatedData ?? null
}

/** Sends one answer; returns where the browser goes next, "" when the reply names no web address. */
async function answerOAuthRequest(
  kind: OAuthRequestKind,
  challenge: string,
  decision: "/accept" | "/reject",
  data?: object
): Promise<string> {
  const response = await request<APIResponse<{ redirect_to?: string } | null>>(
    challengePath(kind, challenge, decision),
    { method: "POST", data }
  )
  return normalizeExternalHttpUrl(response.updatedData?.redirect_to ?? "") ?? ""
}

export async function acceptOAuthLogin(challenge: string): Promise<string> {
  return await answerOAuthRequest("login", challenge, "/accept")
}

export async function acceptOAuthConsent(challenge: string, grant: OAuthConsentGrant): Promise<string> {
  return await answerOAuthRequest("consent", challenge, "/accept", grant)
}

export async function acceptOAuthLogout(challenge: string): Promise<string> {
  return await answerOAuthRequest("logout", challenge, "/accept")
}

/** Declines a sign-in or a consent; the app is told `access_denied` with the description. */
export async function denyOAuthRequest(kind: "login" | "consent", challenge: string, errorDescription: string): Promise<string> {
  return await answerOAuthRequest(kind, challenge, "/reject", {
    error: "access_denied",
    errorDescription,
    statusCode: 403,
  })
}

/** Declines a sign-out. Hydra names no address for that: the browser stays here. */
export async function rejectOAuthLogout(challenge: string): Promise<void> {
  await answerOAuthRequest("logout", challenge, "/reject")
}
