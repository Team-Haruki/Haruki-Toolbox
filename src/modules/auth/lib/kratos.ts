import { asRecord, readBoolean, readOptionalString } from "@/lib/record-utils"
import { buildKratosUrl, fetchKratosSessionState, KRATOS_TIMEOUT_MS } from "@/core/session/kratos-client"
import { KratosRequestError } from "@/core/session/kratos-errors"

export type KratosFlowType = "login" | "registration" | "recovery" | "verification" | "settings"
interface KratosBrowserFlowRedirectOptions {
  returnTo?: string
  /**
   * Login flows only: `aal2` asks the signed-in session for its second factor
   * instead of a first sign-in. Kratos refuses it without a session.
   */
  aal?: "aal2"
  /** Login flows only: a signed-in person signs in once more, which renews `authenticated_at`. */
  refresh?: boolean
}

export interface KratosUiMessage {
  id?: number
  text?: string
  type?: string
  context?: Record<string, unknown>
}

export interface KratosUiNodeAttributes {
  name?: string
  type?: string
  value?: unknown
  required?: boolean
  disabled?: boolean
  src?: string
  id?: string
  nonce?: string
  integrity?: string
  crossorigin?: string
  referrerpolicy?: string
  async?: boolean
  defer?: boolean
  onclick?: string
  onclickTrigger?: string
  onload?: string
  onloadTrigger?: string
  autocomplete?: string
  node_type?: string
  [key: string]: unknown
}

export interface KratosUiNode {
  type?: string
  group?: string
  messages?: KratosUiMessage[]
  meta?: {
    label?: {
      /** Kratos text id (text/message_*.go), e.g. 1070005 "Submit" or 1070008 "Resend code". */
      id?: number
      text?: string
    }
  }
  attributes?: KratosUiNodeAttributes
}

export interface KratosBrowserFlow {
  id: string
  return_to?: string
  /** The request that made Kratos start the flow. */
  request_url?: string
  /** Flow state, e.g. "choose_method", "sent_email" or "passed_challenge" for verification. */
  state?: string
  /** Login flows only: true when Kratos asked the signed-in user to prove it is still them. */
  refresh?: boolean
  /** Login flows only: `aal2` when the flow asks for the second factor. */
  requested_aal?: string
  ui: {
    action: string
    method: string
    messages?: KratosUiMessage[]
    nodes: KratosUiNode[]
  }
}

interface KratosDeleteSessionsCount {
  count?: number
}

export interface KratosFlowError {
  id?: string
  code?: number
  reason?: string
  message?: string
  details?: unknown
}

export interface KratosSessionDevice {
  id: string
  ipAddress?: string
  location?: string
  userAgent?: string
}

export interface KratosSessionInfo {
  id: string
  active: boolean
  issuedAt?: string
  authenticatedAt?: string
  expiresAt?: string
  aal?: string
  devices: KratosSessionDevice[]
  current: boolean
}

/** Path and query that start a Kratos browser flow. */
export function buildKratosBrowserFlowPath(
  flowType: KratosFlowType,
  options: KratosBrowserFlowRedirectOptions = {}
): string {
  const query = new URLSearchParams()
  if (flowType === "login" && options.aal) {
    query.set("aal", options.aal)
  }
  if (flowType === "login" && options.refresh) {
    query.set("refresh", "true")
  }
  if (options.returnTo?.trim()) {
    query.set("return_to", options.returnTo.trim())
  }

  const suffix = query.toString()
  return suffix
    ? `/self-service/${flowType}/browser?${suffix}`
    : `/self-service/${flowType}/browser`
}

export function redirectToKratosBrowserFlow(
  flowType: KratosFlowType,
  options: KratosBrowserFlowRedirectOptions = {}
) {
  if (typeof window === "undefined") {
    return
  }

  window.location.assign(buildKratosUrl(buildKratosBrowserFlowPath(flowType, options)))
}

/** An expired flow is refused with 410, and the answer still names its `return_to`. */
export function readExpiredFlowReturnTo(body: unknown): string {
  const details = asRecord(asRecord(asRecord(body)?.error)?.details)
  return (details && readOptionalString(details, ["return_to"])) ?? ""
}

export async function fetchKratosBrowserFlow(flowType: KratosFlowType, flowId: string): Promise<KratosBrowserFlow> {
  const response = await fetch(
    buildKratosUrl(`/self-service/${flowType}/flows?id=${encodeURIComponent(flowId)}`),
    {
      credentials: "include",
      headers: {
        Accept: "application/json",
      },
      signal: AbortSignal.timeout(KRATOS_TIMEOUT_MS),
    }
  )

  if (!response.ok) {
    const body = await response.json().catch(() => null) as unknown
    throw new KratosRequestError(`${flowType} flow`, response.status, readExpiredFlowReturnTo(body))
  }

  return await response.json() as KratosBrowserFlow
}

export async function fetchKratosFlowError(errorId: string): Promise<KratosFlowError> {
  const response = await fetch(
    buildKratosUrl(`/self-service/errors?id=${encodeURIComponent(errorId)}`),
    {
      credentials: "include",
      headers: {
        Accept: "application/json",
      },
      signal: AbortSignal.timeout(KRATOS_TIMEOUT_MS),
    }
  )

  if (!response.ok) {
    throw new KratosRequestError("error flow", response.status)
  }

  const payload = await response.json() as unknown
  const root = asRecord(payload)
  const error = asRecord(root?.error)
  if (!error) {
    return {}
  }

  const codeValue = error.code
  const numericCode = typeof codeValue === "number"
    ? codeValue
    : typeof codeValue === "string"
      ? Number.parseInt(codeValue, 10)
      : Number.NaN

  return {
    id: readOptionalString(error, ["id"]),
    code: Number.isFinite(numericCode) ? numericCode : undefined,
    reason: readOptionalString(error, ["reason"]),
    message: readOptionalString(error, ["message"]),
    details: error.details,
  }
}

function normalizeKratosSessionDevice(value: unknown): KratosSessionDevice | null {
  const device = asRecord(value)
  if (!device) {
    return null
  }

  const id = readOptionalString(device, ["id"]) ?? ""
  if (!id) {
    return null
  }

  return {
    id,
    ipAddress: readOptionalString(device, ["ip_address", "ipAddress"]),
    location: readOptionalString(device, ["location"]),
    userAgent: readOptionalString(device, ["user_agent", "userAgent"]),
  }
}

function normalizeKratosSession(value: unknown, options: { currentId?: string; current?: boolean } = {}): KratosSessionInfo | null {
  const session = asRecord(value)
  if (!session) {
    return null
  }

  const id = readOptionalString(session, ["id"]) ?? ""
  if (!id) {
    return null
  }

  const devicesRaw = Array.isArray(session.devices) ? session.devices : []
  const devices = devicesRaw
    .map((device) => normalizeKratosSessionDevice(device))
    .filter((device): device is KratosSessionDevice => device !== null)

  const explicitCurrent = options.current === true
  const compareCurrent = options.currentId ? id === options.currentId : false

  return {
    id,
    active: readBoolean(session, ["active"], true),
    issuedAt: readOptionalString(session, ["issued_at", "issuedAt"]),
    authenticatedAt: readOptionalString(session, ["authenticated_at", "authenticatedAt"]),
    expiresAt: readOptionalString(session, ["expires_at", "expiresAt"]),
    aal: readOptionalString(session, ["authenticator_assurance_level", "authenticatorAssuranceLevel"]),
    devices,
    current: explicitCurrent || compareCurrent,
  }
}

/** The current session for the devices page; a signed-out browser rejects with `KratosRequestError(401)`. */
export async function fetchKratosCurrentSession(): Promise<KratosSessionInfo | null> {
  const state = await fetchKratosSessionState()
  if (state.status !== "active") {
    throw new KratosRequestError("whoami", state.status === "none" ? 401 : 403)
  }

  return normalizeKratosSession(state.session, { current: true })
}

/** Every session of the identity; a signed-out browser rejects with `KratosRequestError(401)`. */
export async function fetchKratosMySessions(): Promise<KratosSessionInfo[]> {
  const response = await fetch(buildKratosUrl("/sessions"), {
    credentials: "include",
    headers: {
      Accept: "application/json",
    },
    signal: AbortSignal.timeout(KRATOS_TIMEOUT_MS),
  })

  if (!response.ok) {
    throw new KratosRequestError("sessions", response.status)
  }

  const payload = await response.json() as unknown
  if (!Array.isArray(payload)) {
    return []
  }

  return payload
    .map((entry) => normalizeKratosSession(entry))
    .filter((entry): entry is KratosSessionInfo => entry !== null)
}

export async function disableKratosSession(sessionId: string): Promise<void> {
  const response = await fetch(buildKratosUrl(`/sessions/${encodeURIComponent(sessionId)}`), {
    method: "DELETE",
    credentials: "include",
    headers: {
      Accept: "application/json",
    },
    signal: AbortSignal.timeout(KRATOS_TIMEOUT_MS),
  })

  if (!response.ok) {
    throw new Error(`kratos session revoke failed: ${response.status}`)
  }
}

export async function disableKratosOtherSessions(): Promise<number | null> {
  const response = await fetch(buildKratosUrl("/sessions"), {
    method: "DELETE",
    credentials: "include",
    headers: {
      Accept: "application/json",
    },
    signal: AbortSignal.timeout(KRATOS_TIMEOUT_MS),
  })

  if (!response.ok) {
    throw new Error(`kratos revoke other sessions failed: ${response.status}`)
  }

  if (response.status === 204) {
    return null
  }

  const payload = await response.json() as KratosDeleteSessionsCount
  return typeof payload.count === "number" ? payload.count : null
}
