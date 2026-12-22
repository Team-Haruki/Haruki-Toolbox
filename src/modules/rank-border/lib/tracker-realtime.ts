import { shallowReadonly, shallowRef } from "vue"
import type { RankBorderRealtimeEvent, RankBorderRealtimeOnline } from "../api/tracker-parse"
import type { RankBorderRealtimeHandler, RankBorderRealtimeSubscription } from "../api/tracker-socket"
import type { RankBorderRealtimeTopic } from "../api/tracker-transport"
import { jitterReconnectDelay } from "./realtime-refresh"

const RECONNECT_MIN_MS = 1_000
const RECONNECT_MAX_MS = 30_000

/**
 * `error` lasts from the first failure until the subscription is back, however
 * many attempts that takes.
 */
export type TrackerRealtimeState = "closed" | "connecting" | "ready" | "error"

export type TrackerRealtimeOptions = {
  subscribe: (topic: RankBorderRealtimeTopic, handler: RankBorderRealtimeHandler) => Promise<RankBorderRealtimeSubscription>
  /** The followed event has new data. */
  onUpdated: (event: Extract<RankBorderRealtimeEvent, { type: "updated" }>) => void
  /** Subscribed again after a failure. Pushes sent in between are lost, so the page has to catch up. */
  onReconnected: () => void
  /** The subscription ended for whatever reason: what it announced no longer counts. */
  onDisconnected?: () => void
}

/**
 * Follows the pushes of one event at a time and keeps the subscription alive:
 * a refused or lost one is asked for again with growing pauses. Whatever
 * arrives late for an event that is no longer followed is dropped, and a
 * subscription that only succeeds then is given back.
 */
export function createTrackerRealtime(options: TrackerRealtimeOptions) {
  const state = shallowRef<TrackerRealtimeState>("closed")
  /** Viewer counts of the followed event, while subscribed. */
  const online = shallowRef<RankBorderRealtimeOnline | null>(null)

  let topic: RankBorderRealtimeTopic | null = null
  let subscription: RankBorderRealtimeSubscription | null = null
  // Only the newest attempt may speak.
  let attempt = 0
  let reconnectTimer: ReturnType<typeof setTimeout> | null = null
  let reconnectDelayMs = RECONNECT_MIN_MS
  let disposed = false

  /** Follow this event, or none. Asking for the current one again changes nothing. */
  function follow(next: RankBorderRealtimeTopic | null) {
    if (disposed || isSameTopic(topic, next)) {
      return
    }
    disconnect()
    topic = next
    reconnectDelayMs = RECONNECT_MIN_MS
    state.value = next ? "connecting" : "closed"
    connect()
  }

  function connect() {
    if (!topic) {
      return
    }
    attempt += 1
    const own = attempt
    options.subscribe(topic, (event) => {
      if (own === attempt) {
        handleEvent(event)
      }
    }).then((created) => {
      if (own !== attempt) {
        created.unsubscribe()
        return
      }
      const reconnected = state.value === "error"
      subscription = created
      online.value = created.online
      state.value = "ready"
      reconnectDelayMs = RECONNECT_MIN_MS
      if (reconnected) {
        options.onReconnected()
      }
    }, () => {
      if (own === attempt) {
        reconnectLater()
      }
    })
  }

  function handleEvent(event: RankBorderRealtimeEvent) {
    if (event.type === "closed") {
      reconnectLater()
    } else if (event.type === "online") {
      online.value = event.online
    } else {
      options.onUpdated(event)
    }
  }

  function reconnectLater() {
    disconnect()
    state.value = "error"
    const delay = jitterReconnectDelay(reconnectDelayMs)
    reconnectDelayMs = Math.min(RECONNECT_MAX_MS, reconnectDelayMs * 2)
    reconnectTimer = setTimeout(() => {
      reconnectTimer = null
      connect()
    }, delay)
  }

  /** Skips the pause before the next attempt; does nothing while there is no attempt to wait for. */
  function reconnectNow() {
    if (clearReconnectTimer()) {
      connect()
    }
  }

  function disconnect() {
    attempt += 1
    clearReconnectTimer()
    subscription?.unsubscribe()
    subscription = null
    online.value = null
    options.onDisconnected?.()
  }

  function clearReconnectTimer(): boolean {
    if (!reconnectTimer) {
      return false
    }
    clearTimeout(reconnectTimer)
    reconnectTimer = null
    return true
  }

  /** The page is left: unsubscribes for good, including a subscription still being made. */
  function dispose() {
    follow(null)
    disposed = true
  }

  return {
    state: shallowReadonly(state),
    online: shallowReadonly(online),
    follow,
    reconnectNow,
    dispose,
  }
}

function isSameTopic(left: RankBorderRealtimeTopic | null, right: RankBorderRealtimeTopic | null): boolean {
  return left === right || (
    left != null && right != null
    && left.endpoint === right.endpoint
    && left.region === right.region
    && left.eventId === right.eventId
  )
}
