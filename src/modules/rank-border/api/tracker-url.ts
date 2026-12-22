import { normalizeTrackerEndpoint } from "../lib/rank-border"

/**
 * One tracker endpoint, three addresses: REST, the WebSocket (`/ws`) and its
 * ticket (`/ws-ticket`). The endpoint may be absolute, relative to this site,
 * or already name the WebSocket.
 */

const LOCAL_TRACKER_HOSTS = new Set(["localhost", "127.0.0.1", "0.0.0.0", "::1", "[::1]"])

export function resolveRankBorderTrackerWebSocketUrl(endpoint: string, origin = getTrackerOrigin()): string {
  const url = parseTrackerEndpoint(endpoint, origin)
  if (!url) {
    return ""
  }
  url.protocol = url.protocol === "https:" || url.protocol === "wss:" ? "wss:" : "ws:"
  url.pathname = `${trimWebSocketPath(url.pathname)}/ws`
  return url.toString()
}

export function resolveRankBorderTrackerWebSocketTicketUrl(endpoint: string, origin = getTrackerOrigin()): string {
  const url = parseTrackerEndpoint(endpoint, origin)
  if (!url) {
    return ""
  }
  setHttpScheme(url)
  url.pathname = `${trimWebSocketPath(url.pathname)}/ws-ticket`
  return url.toString()
}

export function resolveRankBorderTrackerRestEndpoint(endpoint: string): string {
  const normalized = normalizeTrackerEndpoint(endpoint)
  if (!/^wss?:\/\//i.test(normalized)) {
    return normalized
  }

  const url = new URL(normalized)
  setHttpScheme(url)
  url.pathname = trimWebSocketPath(url.pathname)
  return normalizeTrackerEndpoint(url.toString())
}

export function isLocalTrackerEndpoint(endpoint: string): boolean {
  const url = parseTrackerEndpoint(endpoint, getTrackerOrigin())
  return url != null && (LOCAL_TRACKER_HOSTS.has(url.hostname) || url.hostname.endsWith(".localhost"))
}

/** The development tracker with made-up data, whose card art is served by this site. */
export function isLocalMockTrackerEndpoint(endpoint: string): boolean {
  const normalized = normalizeTrackerEndpoint(endpoint)
  return normalized === "http://127.0.0.1:18777" || normalized === "http://localhost:18777"
}

function parseTrackerEndpoint(endpoint: string, origin: string): URL | null {
  const normalized = normalizeTrackerEndpoint(endpoint)
  if (!normalized) {
    return null
  }

  try {
    const absolute = /^(?:https?|wss?):\/\//i.test(normalized)
    const url = new URL(absolute || normalized.startsWith("/") ? normalized : `/${normalized}`, origin)
    url.hash = ""
    return url
  } catch {
    return null
  }
}

function setHttpScheme(url: URL) {
  if (url.protocol === "wss:") {
    url.protocol = "https:"
  } else if (url.protocol === "ws:") {
    url.protocol = "http:"
  }
}

function trimWebSocketPath(pathname: string): string {
  return trimTrailingSlashes(trimTrailingSlashes(pathname).replace(/\/ws$/i, ""))
}

function trimTrailingSlashes(value: string): string {
  let end = value.length
  while (end > 0 && value[end - 1] === "/") {
    end -= 1
  }
  return value.slice(0, end)
}

function getTrackerOrigin(): string {
  return typeof window === "undefined" ? "http://localhost" : window.location.href
}
