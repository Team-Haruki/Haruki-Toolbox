// What the app's own authorize request (`request_url` of a challenge) says,
// and whom a challenge belongs to.

import { normalizeExternalHttpUrl } from "@/lib/external-url"
import type { OAuthChallengeClient } from "@/modules/oauth-provider/api/challenges"

/** The identifiers of the signed-in person a Hydra subject may carry. */
export interface ConsentLocalIdentity {
  userId: string | null | undefined
  kratosIdentityId: string | null | undefined
}

/**
 * Whether a consent challenge was issued for someone other than the person
 * signed in now. The backend binds the Hydra subject to the Kratos identity id
 * when the account has one and to the toolbox user id otherwise, so the local
 * identity matches when either id equals the subject.
 *
 * Without a known Kratos identity id the answer is "no": the subject is then
 * most likely that unknown identity id, and a false mismatch would block a
 * legitimate authorization. The backend checks the subject again on accept.
 */
export function isConsentSubjectMismatch(subject: string | null | undefined, identity: ConsentLocalIdentity): boolean {
  const normalizedSubject = subject?.trim() ?? ""
  const kratosIdentityId = identity.kratosIdentityId?.trim() ?? ""
  const userId = identity.userId?.trim() ?? ""
  if (!normalizedSubject || !kratosIdentityId) {
    return false
  }
  return normalizedSubject !== kratosIdentityId && normalizedSubject !== userId
}

/**
 * The authorize URL that restarts the flow for another account: the
 * challenge's `request_url` (the client's original /oauth2/auth request, so
 * state and PKCE stay the client's) with `prompt=login`, which makes Hydra
 * issue a fresh login challenge instead of reusing its remembered session.
 * Returns null when the challenge carries no usable http(s) request URL.
 */
export function buildSwitchAccountAuthorizeUrl(requestUrl: string | null | undefined): string | null {
  const authorizeUrl = normalizeExternalHttpUrl(requestUrl ?? "")
  if (!authorizeUrl) {
    return null
  }
  const url = new URL(authorizeUrl)
  const prompts = (url.searchParams.get("prompt") ?? "")
    .split(/\s+/)
    .filter((value) => value !== "" && value !== "none")
  if (!prompts.includes("login")) {
    prompts.push("login")
  }
  url.searchParams.set("prompt", prompts.join(" "))
  return url.toString()
}

function readAuthorizeParam(requestUrl: string | null | undefined, name: string): string {
  const authorizeUrl = normalizeExternalHttpUrl(requestUrl ?? "")
  return authorizeUrl ? new URL(authorizeUrl).searchParams.get(name) ?? "" : ""
}

/** The app asked with `prompt=none`: it wants an answer without the person seeing a page. */
export function isSilentRequest(requestUrl: string | null | undefined): boolean {
  return readAuthorizeParam(requestUrl, "prompt").split(/\s+/).includes("none")
}

/**
 * Where the browser goes with the answer: a website, or a program on this
 * device. Hydra lets a loopback address use any port and a system hands a
 * custom scheme to whatever program registered it, so "this device" never says
 * which program it is.
 */
export type OAuthReturnTarget = { kind: "website"; host: string } | { kind: "device" }

const LOOPBACK_HOST = /^(?:localhost|127(?:\.\d+){3}|\[::1\])$/

/** Null when the request names no address: the app then has a single registered one, which is not told. */
export function readReturnTarget(requestUrl: string | null | undefined): OAuthReturnTarget | null {
  let target: URL
  try {
    target = new URL(readAuthorizeParam(requestUrl, "redirect_uri"))
  } catch {
    return null
  }
  const isWebsite = (target.protocol === "https:" || target.protocol === "http:") && !LOOPBACK_HOST.test(target.hostname)
  return isWebsite ? { kind: "website", host: target.host } : { kind: "device" }
}

/** Anyone can start a request with a public client's id; a backend that does not tell leaves this false. */
export function isPublicClient(client: OAuthChallengeClient | null | undefined): boolean {
  return client?.token_endpoint_auth_method === "none"
}

/** The name an app goes by here, "" when the request carries none. */
export function readClientName(client: OAuthChallengeClient | null | undefined): string {
  return client?.client_name?.trim() || client?.client_id?.trim() || ""
}
