import type { InheritServer } from "@/types"

/**
 * The game gates inherit behind an AWS WAF CAPTCHA that must be solved by a
 * human on the game's own domain. The backend runs a headless browser on the
 * inherit egress that does exactly that and streams the challenge here over a
 * WebSocket (`/api/inherit/captcha/ws`, proxied to the captcha service); we
 * show its frames and send the owner's clicks. The token never touches this
 * window — the captcha service caches it server-side and the inherit resumes.
 */
export const INHERIT_CAPTCHA_WS_PATH = "/api/inherit/captcha/ws"

export type InheritCaptchaStatus = "connecting" | "solving" | "solved" | "already_valid" | "busy" | "error"

export interface InheritCaptchaServerMessage {
  type: "frame" | "solved" | "already_valid" | "busy" | "error"
  /** base64 JPEG, for `frame`. */
  data?: string
  status?: string
}

/** parseInheritCaptchaMessage reads a server WebSocket frame, or null. */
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
    status: typeof record.status === "string" ? record.status : undefined,
  }
}

/** resolveInheritCaptchaWsUrl is the ws(s):// URL of the captcha proxy. */
export function resolveInheritCaptchaWsUrl(apiBase: string, origin = "http://localhost"): string {
  const safeOrigin = origin || "http://localhost"
  const base = (apiBase || "").trim().replace(/\/+$/, "")
  const path = base + INHERIT_CAPTCHA_WS_PATH
  const url = /^[a-z][a-z0-9+.-]*:\/\//i.test(base) ? new URL(path) : new URL(path, safeOrigin)
  url.protocol = url.protocol === "https:" || url.protocol === "wss:" ? "wss:" : "ws:"
  return url.toString()
}

/** A click on the streamed challenge, in the frame's own pixel coordinates. */
export interface InheritCaptchaClick {
  type: "click"
  x: number
  y: number
}

export type { InheritServer }
