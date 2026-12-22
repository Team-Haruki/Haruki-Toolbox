import { asRecord, readBoolean, readOptionalString } from "@/lib/record-utils"
import type { UserRole } from "@/types/common"
import type { UserSettings } from "@/types/get-settings"
import { KratosRequestError } from "@/core/session/kratos-errors"

/**
 * The part of Kratos the session itself needs: where it lives, who this
 * browser is signed in as and ending that session. The sign-in, sign-up and
 * settings flows are `modules/auth/lib/kratos.ts`.
 */

interface KratosVerifiableAddress {
  value?: string
  verified?: boolean
}

export interface KratosWhoAmIResponse {
  id?: string
  active?: boolean
  issued_at?: string
  authenticated_at?: string
  expires_at?: string
  authenticator_assurance_level?: string
  devices?: Array<Record<string, unknown>>
  identity?: {
    id?: string
    external_id?: string
    traits?: Record<string, unknown>
    metadata_public?: Record<string, unknown>
    metadata_admin?: Record<string, unknown>
    verifiable_addresses?: KratosVerifiableAddress[]
  }
}

/**
 * What `GET /sessions/whoami` says about this browser:
 * - `none`: no session.
 * - `active`: a session Kratos accepts, with the level it reached.
 * - `second-factor-required`: a session that passed the first factor only,
 *   on an account that has a second one. Kratos (`required_aal:
 *   highest_available`) and the backend treat it as signed out until the
 *   second factor is done, and a plain login flow answers "already signed in".
 */
export type KratosSessionState =
  | { status: "none" }
  | { status: "active"; aal: string; session: KratosWhoAmIResponse }
  | { status: "second-factor-required" }

interface KratosLogoutFlow {
  logout_url?: string
}

function normalizeBaseUrl(value: string | undefined): string {
  const normalized = value?.trim() ?? ""
  let end = normalized.length
  while (end > 0 && normalized[end - 1] === "/") {
    end -= 1
  }
  return normalized.slice(0, end)
}

export function getKratosPublicUrl(): string {
  const envUrl = normalizeBaseUrl(import.meta.env.VITE_HARUKI_TOOLBOX_AUTH_URL)
  if (envUrl) {
    return envUrl
  }

  if (typeof window !== "undefined") {
    return window.location.origin
  }

  return ""
}

export function buildKratosUrl(path: string): string {
  const baseUrl = getKratosPublicUrl()
  return baseUrl ? `${baseUrl}${path}` : path
}

/** A Kratos that does not answer must not leave a sign-out or a page that needs the session hanging. */
export const KRATOS_TIMEOUT_MS = 10_000

function requestLogoutStep(url: string): Promise<Response> {
  return fetch(url, {
    credentials: "include",
    headers: {
      // Answered with JSON and 204 instead of redirects.
      Accept: "application/json",
    },
    signal: AbortSignal.timeout(KRATOS_TIMEOUT_MS),
  })
}

/**
 * Ends the Kratos session of this browser without navigating. Rejects when
 * the session may still be alive. A 401 on either step means nobody is
 * signed in any more, which is what the caller wanted.
 */
export async function performKratosLogout(): Promise<void> {
  const flow = await requestLogoutStep(buildKratosUrl("/self-service/logout/browser"))
  if (flow.status === 401) {
    return
  }
  if (!flow.ok) {
    throw new KratosRequestError("logout flow", flow.status)
  }

  const { logout_url: logoutUrl } = await flow.json() as KratosLogoutFlow
  if (typeof logoutUrl !== "string" || logoutUrl.trim() === "") {
    throw new Error("kratos logout flow response is missing logout_url")
  }

  const logout = await requestLogoutStep(logoutUrl)
  if (!logout.ok && logout.status !== 401) {
    throw new KratosRequestError("logout", logout.status)
  }
}

/** Kratos error id of a whoami / settings answer that wants the second factor first. */
const SESSION_AAL2_REQUIRED_ERROR_ID = "session_aal2_required"

/** Reads a whoami response (status and parsed body) as a session state; null when it is neither. */
export function resolveKratosSessionState(status: number, body: unknown): KratosSessionState | null {
  if (status === 401) {
    return { status: "none" }
  }

  if (status === 403) {
    const error = asRecord(asRecord(body)?.error)
    return error && readOptionalString(error, ["id"]) === SESSION_AAL2_REQUIRED_ERROR_ID
      ? { status: "second-factor-required" }
      : null
  }

  if (status < 200 || status >= 300) {
    return null
  }

  const session = asRecord(body)
  if (!session) {
    return null
  }

  return {
    status: "active",
    aal: (readOptionalString(session, ["authenticator_assurance_level"]) ?? "").toLowerCase(),
    session: session as KratosWhoAmIResponse,
  }
}

/**
 * The session as Kratos sees it, including the half-way state after the
 * first factor. Rejects with `KratosRequestError` when Kratos did not answer
 * the question (unreachable, 5xx, an unknown 403).
 */
export async function fetchKratosSessionState(): Promise<KratosSessionState> {
  const response = await fetch(buildKratosUrl("/sessions/whoami"), {
    credentials: "include",
    headers: {
      Accept: "application/json",
    },
    signal: AbortSignal.timeout(KRATOS_TIMEOUT_MS),
  })

  const body = await response.json().catch(() => null) as unknown
  const state = resolveKratosSessionState(response.status, body)
  if (!state) {
    throw new KratosRequestError("whoami", response.status)
  }

  return state
}

export function resolveToolboxUserIdFromKratosSession(session: KratosWhoAmIResponse | null): string | null {
  if (!session) {
    return null
  }

  const identity = asRecord(session.identity)
  if (!identity) {
    return null
  }

  const metadataPublic = asRecord(identity.metadata_public)
  const publicUserId = metadataPublic
    ? readOptionalString(metadataPublic, ["public_user_id", "publicUserId"])
    : undefined

  if (publicUserId) {
    return publicUserId
  }

  const metadataAdmin = asRecord(identity.metadata_admin)
  const legacyUserId = metadataAdmin
    ? readOptionalString(metadataAdmin, ["legacy_user_id", "legacyUserId"])
    : undefined

  if (legacyUserId) {
    return legacyUserId
  }

  const externalId = readOptionalString(identity, ["external_id", "externalId"])
  if (externalId) {
    return externalId
  }

  const traits = asRecord(identity.traits)
  const fallback = traits
    ? readOptionalString(traits, ["public_user_id", "publicUserId", "userId", "legacy_user_id", "legacyUserId"])
    : undefined
  return fallback ?? null
}

function normalizeUserRole(value: unknown): UserRole | undefined {
  if (typeof value !== "string") {
    return undefined
  }

  const normalized = value.trim().toLowerCase().replaceAll("-", "_")
  if (normalized === "super_admin" || normalized === "superadmin") {
    return "super_admin"
  }

  if (normalized === "admin") {
    return "admin"
  }

  if (normalized === "user") {
    return "user"
  }

  return undefined
}

function resolveUserRoleFromRecords(records: Array<Record<string, unknown> | null>): UserRole | undefined {
  for (const record of records) {
    if (!record) {
      continue
    }

    const role = normalizeUserRole(readOptionalString(record, ["role", "user_role", "userRole"]))
    if (role) {
      return role
    }
  }

  for (const record of records) {
    if (!record) {
      continue
    }

    if (readBoolean(record, ["is_super_admin", "isSuperAdmin", "super_admin", "superAdmin"], false)) {
      return "super_admin"
    }

    if (readBoolean(record, ["is_admin", "isAdmin", "admin"], false)) {
      return "admin"
    }
  }

  return undefined
}

export function resolveUserSettingsFromKratosSession(session: KratosWhoAmIResponse | null): UserSettings | null {
  const identity = asRecord(session?.identity)
  if (!identity) {
    return null
  }

  const toolboxUserId = resolveToolboxUserIdFromKratosSession(session)
  const traits = asRecord(identity.traits)
  const metadataPublic = asRecord(identity.metadata_public)
  const metadataAdmin = asRecord(identity.metadata_admin)
  const verifiableAddresses = Array.isArray(identity?.verifiable_addresses)
    ? identity.verifiable_addresses
    : []

  const name = traits ? readOptionalString(traits, ["name", "display_name", "username"]) : undefined
  const emailFromTraits = traits ? readOptionalString(traits, ["email"]) : undefined
  const firstVerifiableAddress = verifiableAddresses.find((item) => typeof item?.value === "string" && item.value.trim() !== "")
  const email = emailFromTraits ?? firstVerifiableAddress?.value
  const emailVerifiedFromTraits = traits?.email_verified
  const emailVerified = typeof emailVerifiedFromTraits === "boolean"
    ? emailVerifiedFromTraits
    : firstVerifiableAddress?.verified === true

  return {
    userId: toolboxUserId ?? undefined,
    kratosIdentityId: readOptionalString(identity, ["id"]),
    name,
    role: resolveUserRoleFromRecords([metadataAdmin, metadataPublic, traits]),
    emailInfo: email ? { email, verified: emailVerified } : undefined,
  }
}
