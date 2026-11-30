import type { InheritServer } from "@/types"

/**
 * The game sits behind an AWS WAF CAPTCHA. When an inherit call is refused
 * with `captcha_required`, the owner completes the challenge on a page the
 * backend serves and relays through the inherit egress, so the token AWS WAF
 * issues is valid from the backend's IP. The served page tells this window
 * the outcome with `postMessage`; it never carries the token (the page posts
 * that to the backend itself).
 */
export const INHERIT_CAPTCHA_MESSAGE_SOURCE = "haruki-captcha"

export type InheritCaptchaStatus = "success" | "store_failed" | "error"

export interface InheritCaptchaMessage {
  status: InheritCaptchaStatus
  /** A short, non-secret reason, set only when `status` is `error`. */
  error?: string
}

/**
 * parseInheritCaptchaMessage reads a window message from the captcha page,
 * returning null for anything that is not one of ours.
 */
export function parseInheritCaptchaMessage(data: unknown): InheritCaptchaMessage | null {
  if (!data || typeof data !== "object") return null
  const record = data as Record<string, unknown>
  if (record.source !== INHERIT_CAPTCHA_MESSAGE_SOURCE) return null
  const status = record.status
  if (status !== "success" && status !== "store_failed" && status !== "error") return null
  const error = typeof record.error === "string" ? record.error : undefined
  return { status, error }
}

/**
 * resolveInheritCaptchaUrl is the absolute URL of the captcha page for a
 * server, built from the API base the same way the job WebSocket URL is.
 */
export function resolveInheritCaptchaUrl(apiBase: string, server: InheritServer, origin = "http://localhost"): string {
  const safeOrigin = origin || "http://localhost"
  const base = apiBase.trim().replace(/\/+$/, "")
  const path = `${base}/api/inherit/captcha/${encodeURIComponent(server)}`
  const url = /^[a-z][a-z0-9+.-]*:\/\//i.test(base) ? new URL(path) : new URL(path, safeOrigin)
  url.hash = ""
  return url.toString()
}
