/**
 * The game gates its inherit calls behind an AWS WAF CAPTCHA that a human must
 * solve on the game's own domain. A job that needs one pauses in
 * `awaiting_captcha`; the backend then runs the challenge in a headless
 * browser on its inherit egress and streams it here over a WebSocket
 * (`/api/inherit/captcha/ws`). We show its frames and send the owner's clicks.
 * The token never reaches this window: the backend keeps it and the job goes on.
 */
export const INHERIT_CAPTCHA_WS_PATH = "/api/inherit/captcha/ws"

/** How long to wait before asking again while someone else is solving. */
export const INHERIT_CAPTCHA_BUSY_RETRY_MS = 3_000
/** How long to wait for the job to resume after the backend confirms the result. */
export const INHERIT_CAPTCHA_RESULT_GRACE_MS = 8_000

export type InheritCaptchaStatus = "connecting" | "solving" | "busy" | "solved" | "error"

export type InheritCaptchaErrorReason = "timeout" | "unavailable" | "verification_lost"

export interface InheritCaptchaServerMessage {
  type: "frame" | "solved" | "already_valid" | "busy" | "error"
  /** base64 JPEG, for `frame`. */
  data?: string
  /** Size of the frame in its own pixels, for `frame`. */
  width?: number
  height?: number
  status?: string
}

export interface InheritCaptchaFrame {
  data: string
  width: number
  height: number
}

/** The size the challenge is drawn at until a frame says otherwise. */
export const INHERIT_CAPTCHA_DEFAULT_SIZE = { width: 400, height: 534 } as const

function positiveInt(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value) && value > 0 ? Math.round(value) : undefined
}

/** parseInheritCaptchaMessage reads a server WebSocket message, or null. */
export function parseInheritCaptchaMessage(raw: unknown): InheritCaptchaServerMessage | null {
  if (typeof raw !== "string") return null
  let obj: unknown
  try {
    obj = JSON.parse(raw)
  } catch {
    return null
  }
  if (!obj || typeof obj !== "object") return null
  const record = obj as Record<string, unknown>
  const type = record.type
  if (type !== "frame" && type !== "solved" && type !== "already_valid" && type !== "busy" && type !== "error") {
    return null
  }
  return {
    type,
    data: typeof record.data === "string" ? record.data : undefined,
    width: positiveInt(record.width),
    height: positiveInt(record.height),
    status: typeof record.status === "string" ? record.status : undefined,
  }
}

/** inheritCaptchaErrorReason sorts an `error` message's status into what the owner is told. */
export function inheritCaptchaErrorReason(status: string | undefined): InheritCaptchaErrorReason {
  if (status === "verification_lost" || status === "token_store_failed") return "verification_lost"
  return status === "idle_timeout" || status === "timeout" ? "timeout" : "unavailable"
}

/** resolveInheritCaptchaWsUrl is the ws(s):// URL of the captcha socket. */
export function resolveInheritCaptchaWsUrl(apiBase: string, origin = "http://localhost"): string {
  const safeOrigin = origin || "http://localhost"
  const base = (apiBase || "").trim().replace(/\/+$/, "")
  const path = base + INHERIT_CAPTCHA_WS_PATH
  const url = /^[a-z][a-z0-9+.-]*:\/\//i.test(base) ? new URL(path) : new URL(path, safeOrigin)
  url.protocol = url.protocol === "https:" || url.protocol === "wss:" ? "wss:" : "ws:"
  return url.toString()
}

/** A click on the streamed challenge, in the frame's own pixels. */
export interface InheritCaptchaClick {
  type: "click"
  x: number
  y: number
}

/**
 * inheritCaptchaClickPoint maps a pointer position over the drawn challenge
 * (`rect`, in CSS pixels) to the frame's own pixels; null when it is outside.
 */
export function inheritCaptchaClickPoint(
  clientX: number,
  clientY: number,
  rect: { left: number; top: number; width: number; height: number },
  frame: { width: number; height: number },
): { x: number; y: number } | null {
  if (rect.width <= 0 || rect.height <= 0) return null
  const x = Math.round(((clientX - rect.left) * frame.width) / rect.width)
  const y = Math.round(((clientY - rect.top) * frame.height) / rect.height)
  if (x < 0 || y < 0 || x > frame.width || y > frame.height) return null
  return { x, y }
}
