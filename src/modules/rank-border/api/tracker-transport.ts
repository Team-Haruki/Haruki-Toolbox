import { fetchWithTimeout } from "@/lib/fetch-with-timeout"
import type { SekaiRegion } from "@/types"
import { normalizeTrackerEndpoint, type RankBorderMode } from "../lib/rank-border"
import {
  normalizeOptionalPositiveInteger,
  normalizePositiveInteger,
  normalizeTrackerVersion,
  readTrackerError,
  toError,
} from "./tracker-parse"
import {
  isTrackerWsProtocolError,
  TrackerSocket,
  type RankBorderRealtimeHandler,
  type RankBorderRealtimeSubscription,
} from "./tracker-socket"
import {
  isLocalTrackerEndpoint,
  resolveRankBorderTrackerRestEndpoint,
  resolveRankBorderTrackerWebSocketTicketUrl,
  resolveRankBorderTrackerWebSocketUrl,
} from "./tracker-url"

export type RankBorderTrackerScope = {
  endpoint: string
  region: SekaiRegion
  eventId: number
  mode: RankBorderMode
  worldBloomCharacterId?: number | null
  playbackAt?: number | null
  /**
   * Private (own-account) lookups only: resolve the subject through the
   * tracker WebSocket. Public data always goes over compressed HTTP.
   */
  useWebSocket?: boolean
  /** Aborts the HTTP requests of a superseded refresh. */
  signal?: AbortSignal
  /**
   * Tracker cache version announced by a realtime `updated` push. When set,
   * live public reads carry `v=` and use the browser's default cache mode, so
   * every read of one version is a single shared, cacheable URL.
   */
  version?: number | null
}

export type RankBorderRealtimeTopic = Pick<RankBorderTrackerScope, "endpoint" | "region" | "eventId">

const REST_TIMEOUT_MS = 15_000
/** After the socket failed, callers fail at once for this long instead of dialing again. */
const WS_FAILURE_COOLDOWN_MS = 2_000

const trackerSockets = new Map<string, TrackerSocket>()
const trackerWsFailures = new Map<string, { until: number; error: Error }>()

/**
 * Public tracker data over plain HTTP (compressed by the tracker, no
 * credentials). With a live `version` the URL carries `v=` and the browser's
 * default cache mode applies: the tracker marks the current version immutable,
 * so repeated reads of one version (other tabs, visibility catch-ups) are
 * answered from the HTTP cache. Without one the request revalidates
 * (`no-cache`), so a matching ETag costs a 304 instead of the body.
 */
export async function fetchPublicTrackerJson(path: string, search: URLSearchParams, scope: RankBorderTrackerScope): Promise<unknown> {
  const baseUrl = requireTrackerEndpoint(scope.endpoint)
  const version = normalizeOptionalPositiveInteger(scope.playbackAt) == null ? normalizeTrackerVersion(scope.version) : null
  const query = withPlayback(search, scope.playbackAt)
  if (version != null) {
    query.set("v", String(version))
  }
  return fetchTrackerJsonViaRest(baseUrl, `${path}?${query}`, {
    credentials: "omit",
    cache: version == null ? "no-cache" : "default",
    signal: scope.signal,
  })
}

/**
 * Private (own-account) lookups: over the WebSocket, whose ticket carries the
 * session subject, or with browser credentials where REST fallback is allowed.
 */
export async function fetchPrivateTrackerJson(path: string, search: URLSearchParams, scope: RankBorderTrackerScope): Promise<unknown> {
  const baseUrl = requireTrackerEndpoint(scope.endpoint)
  const requestPath = `${path}?${withPlayback(search, scope.playbackAt)}`
  if (scope.useWebSocket) {
    try {
      return await throughTrackerSocket(baseUrl, (socket) => socket.request(requestPath))
    } catch (error) {
      if (isTrackerWsProtocolError(error) || !shouldAllowTrackerRestFallback(baseUrl)) {
        throw toError(error, "Tracker WebSocket request failed")
      }
    }
  }

  return fetchTrackerJsonViaRest(baseUrl, requestPath, {
    credentials: "include",
    cache: "no-store",
    signal: scope.signal,
  })
}

/** Hears the pushes of one event until unsubscribed or told that the connection is `closed`. */
export async function subscribeRankBorderRealtime(
  topic: RankBorderRealtimeTopic,
  handler: RankBorderRealtimeHandler,
): Promise<RankBorderRealtimeSubscription> {
  const eventId = normalizePositiveInteger(topic.eventId)
  return throughTrackerSocket(
    requireTrackerEndpoint(topic.endpoint),
    (socket) => socket.subscribe({ region: topic.region, eventId }, handler),
  )
}

/** `/api/v2/web/events/{server}/{event}/leaderboards/{total|world-bloom/{character}}/{suffix}` */
export function buildWebLeaderboardV2Path(scope: RankBorderTrackerScope, suffix: string): string {
  const base = `/api/v2/web/events/${scope.region}/${normalizePositiveInteger(scope.eventId)}/leaderboards`
  if (scope.mode === "world_bloom") {
    return `${base}/world-bloom/${normalizePositiveInteger(scope.worldBloomCharacterId)}/${suffix}`
  }
  return `${base}/total/${suffix}`
}

async function fetchTrackerJsonViaRest(baseUrl: string, path: string, init: RequestInit): Promise<unknown> {
  return fetchWithTimeout(
    `${resolveRankBorderTrackerRestEndpoint(baseUrl)}${path}`,
    { ...init, timeoutMs: REST_TIMEOUT_MS },
    async (response) => {
      if (!response.ok) {
        throw await readTrackerError(response, "Tracker request")
      }
      return response.json() as Promise<unknown>
    },
  )
}

async function throughTrackerSocket<T>(baseUrl: string, use: (socket: TrackerSocket) => Promise<T>): Promise<T> {
  const wsUrl = resolveRankBorderTrackerWebSocketUrl(baseUrl)
  const ticketUrl = resolveRankBorderTrackerWebSocketTicketUrl(baseUrl)
  if (!wsUrl || !ticketUrl) {
    throw new Error("Tracker WebSocket endpoint is unavailable")
  }

  const failure = trackerWsFailures.get(wsUrl)
  if (failure && failure.until > Date.now()) {
    throw failure.error
  }

  let socket = trackerSockets.get(wsUrl)
  if (!socket) {
    socket = new TrackerSocket(wsUrl, ticketUrl)
    trackerSockets.set(wsUrl, socket)
  }
  try {
    return await use(socket)
  } catch (error) {
    if (!isTrackerWsProtocolError(error)) {
      trackerWsFailures.set(wsUrl, {
        until: Date.now() + WS_FAILURE_COOLDOWN_MS,
        error: toError(error, "Tracker WebSocket endpoint is unavailable"),
      })
    }
    throw error
  }
}

function requireTrackerEndpoint(endpoint: string): string {
  const baseUrl = normalizeTrackerEndpoint(endpoint)
  if (!baseUrl) {
    throw new Error("Tracker endpoint is empty")
  }
  return baseUrl
}

function shouldAllowTrackerRestFallback(endpoint: string): boolean {
  return import.meta.env.DEV
    || import.meta.env.VITE_HARUKI_EVENT_TRACKER_ALLOW_REST_FALLBACK === "true"
    || isLocalTrackerEndpoint(endpoint)
}

function withPlayback(search: URLSearchParams, playbackAt: number | null | undefined): URLSearchParams {
  const query = new URLSearchParams(search)
  const timestamp = normalizeOptionalPositiveInteger(playbackAt)
  if (timestamp != null) {
    query.set("at", String(timestamp))
    query.set("timestamp", String(timestamp))
  }
  return query
}
