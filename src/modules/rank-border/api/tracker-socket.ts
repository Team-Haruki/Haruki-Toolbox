import { currentSessionEpoch } from "@/core/session/local-session"
import { fetchWithTimeout } from "@/lib/fetch-with-timeout"
import { asRecord } from "@/lib/record-utils"
import type { SekaiRegion } from "@/types"
import {
  createTrackerError,
  normalizeRealtimeOnline,
  parseRealtimeEvent,
  readTrackerError,
  toError,
  type RankBorderRealtimeEvent,
  type RankBorderRealtimeOnline,
  type RankBorderTrackerError,
} from "./tracker-parse"

export type RankBorderRealtimeSubscription = {
  /** How many people watch, as of the subscription; pushes keep it current. */
  online: RankBorderRealtimeOnline | null
  unsubscribe: () => void
}

export type RankBorderRealtimeHandler = (event: RankBorderRealtimeEvent) => void

/** The ticket and the handshake together. */
const OPEN_TIMEOUT_MS = 10_000
const REQUEST_TIMEOUT_MS = 15_000
/**
 * After this long without a message either way, a socket nobody uses is closed
 * (moving between the list and a detail page does not dial again), and one
 * that pages listen on is asked for a sign of life.
 */
const SILENCE_MS = 30_000

type PendingRequest = {
  resolve: (value: unknown) => void
  reject: (error: Error) => void
  timer: ReturnType<typeof setTimeout>
}

type TrackerWsError = RankBorderTrackerError & {
  trackerWsProtocolError?: boolean
}

/**
 * One open socket with everything that lives and dies with it. The tracker
 * keeps one subscription per socket and topic, so the topic is given up only
 * when its last listener leaves.
 */
type Connection = {
  socket: WebSocket
  /** The session its ticket was issued for. */
  sessionEpoch: number
  pending: Map<string, PendingRequest>
  topics: Map<string, Set<RankBorderRealtimeHandler>>
  /** Messages heard so far: tells a slow answer from a socket that is dead but still counts as open. */
  heard: number
  silenceTimer?: ReturnType<typeof setTimeout>
}

/** A connection being made, for the session that asked for it. */
type Opening = {
  sessionEpoch: number
  connection: Promise<Connection>
}

/**
 * The tracker WebSocket: requests of the person's own account and pushes of
 * the events a page follows, on one connection that is opened on demand and
 * closed again when nothing uses it.
 */
export class TrackerSocket {
  private readonly url: string
  private readonly ticketUrl: string
  private connection: Connection | null = null
  private opening: Opening | null = null
  private nextId = 1

  constructor(url: string, ticketUrl: string) {
    this.url = url
    this.ticketUrl = ticketUrl
  }

  async request(path: string): Promise<unknown> {
    return this.send(await this.ensureOpen(), { path })
  }

  async subscribe(
    topic: { region: SekaiRegion; eventId: number },
    handler: RankBorderRealtimeHandler,
  ): Promise<RankBorderRealtimeSubscription> {
    const connection = await this.ensureOpen()
    const key = topicKey(topic.region, topic.eventId)
    const listener: RankBorderRealtimeHandler = (event) => handler(event)
    // Listening before the request is sent, so an older subscription released
    // while this one is in flight does not give the topic up.
    const listeners = connection.topics.get(key) ?? new Set()
    connection.topics.set(key, listeners.add(listener))

    const unsubscribe = () => {
      if (!listeners.delete(listener) || listeners.size > 0) {
        return
      }
      connection.topics.delete(key)
      if (connection !== this.connection) {
        return
      }
      if (connection.topics.size === 0 && isSessionOver(connection)) {
        this.disconnect(connection)
        return
      }
      void this.send(connection, { type: "unsubscribe", server: topic.region, eventId: topic.eventId }).catch(() => {})
    }

    try {
      const data = await this.send(connection, { type: "subscribe", server: topic.region, eventId: topic.eventId })
      return { online: normalizeRealtimeOnline(data), unsubscribe }
    } catch (error) {
      unsubscribe()
      throw error
    }
  }

  private async ensureOpen(): Promise<Connection> {
    const current = this.connection
    if (current && (current.socket.readyState !== WebSocket.OPEN || isSessionOver(current))) {
      this.disconnect(current)
    }
    if (this.connection) {
      return this.connection
    }
    const sessionEpoch = currentSessionEpoch()
    if (this.opening?.sessionEpoch !== sessionEpoch) {
      const opening: Opening = {
        sessionEpoch,
        connection: this.open(sessionEpoch).finally(() => {
          if (this.opening === opening) {
            this.opening = null
          }
        }),
      }
      this.opening = opening
    }
    return this.opening.connection
  }

  private async open(sessionEpoch: number): Promise<Connection> {
    if (typeof WebSocket === "undefined") {
      throw new Error("Tracker WebSocket is unavailable")
    }

    const deadline = Date.now() + OPEN_TIMEOUT_MS
    const url = new URL(this.url)
    url.searchParams.set("ticket", await fetchTicket(this.ticketUrl))

    const socket = new WebSocket(url.toString())
    const connection: Connection = { socket, sessionEpoch, pending: new Map(), topics: new Map(), heard: 0 }
    socket.addEventListener("message", (event) => this.handleMessage(connection, event.data))
    socket.addEventListener("close", () => this.disconnect(connection))
    await waitForOpen(socket, deadline - Date.now())
    if (isSessionOver(connection)) {
      socket.close()
      throw new Error("The session ended while the tracker WebSocket was opening")
    }

    this.connection = connection
    return connection
  }

  /** Ends the connection: what waits on it fails, and its listeners hear that it is gone. */
  private disconnect(connection: Connection) {
    if (this.connection === connection) {
      this.connection = null
    }
    const pending = [...connection.pending.values()]
    const listeners = [...connection.topics.values()].flatMap((topic) => [...topic])
    clearTimeout(connection.silenceTimer)
    connection.pending.clear()
    connection.topics.clear()
    connection.socket.close()
    for (const request of pending) {
      clearTimeout(request.timer)
      request.reject(new Error("Tracker WebSocket connection closed"))
    }
    for (const listener of listeners) {
      listener({ type: "closed" })
    }
  }

  private watchSilence(connection: Connection) {
    clearTimeout(connection.silenceTimer)
    connection.silenceTimer = setTimeout(() => {
      if (connection.topics.size === 0) {
        this.disconnect(connection)
      } else {
        // Without an answer the request limit ends the connection.
        this.send(connection, { type: "ping" }).catch(() => {})
      }
    }, SILENCE_MS)
  }

  private send(connection: Connection, payload: Record<string, unknown>): Promise<unknown> {
    const { socket, pending } = connection
    if (socket.readyState !== WebSocket.OPEN) {
      return Promise.reject(new Error("Tracker WebSocket is not connected"))
    }

    const id = `${Date.now().toString(36)}-${this.nextId}`
    this.nextId += 1
    this.watchSilence(connection)
    const heardBefore = connection.heard

    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        pending.delete(id)
        reject(new Error("Tracker WebSocket request timed out"))
        // With other messages coming in, only this answer is slow.
        if (connection.heard === heardBefore) {
          this.disconnect(connection)
        }
      }, REQUEST_TIMEOUT_MS)
      pending.set(id, { resolve, reject, timer })

      try {
        socket.send(JSON.stringify({ id, ...payload }))
      } catch (error) {
        clearTimeout(timer)
        pending.delete(id)
        reject(toError(error, "Tracker WebSocket send failed"))
      }
    })
  }

  private handleMessage(connection: Connection, data: unknown) {
    connection.heard += 1
    this.watchSilence(connection)
    const message = parseMessage(data)
    if (!message) {
      return
    }

    if (typeof message.type === "string") {
      const event = parseRealtimeEvent(message)
      const listeners = event && connection.topics.get(topicKey(event.server, event.eventId))
      for (const listener of [...(listeners ?? [])]) {
        listener(event as RankBorderRealtimeEvent)
      }
      return
    }

    const request = typeof message.id === "string" ? connection.pending.get(message.id) : undefined
    if (!request) {
      return
    }
    clearTimeout(request.timer)
    connection.pending.delete(message.id as string)
    if (message.ok === true) {
      request.resolve(message.data ?? null)
      return
    }
    request.reject(createProtocolError(
      typeof message.error === "string" ? message.error : "Tracker WebSocket request failed",
      typeof message.status === "number" ? message.status : undefined,
    ))
  }
}

/** The tracker answered and refused, as opposed to a connection that does not work. */
export function isTrackerWsProtocolError(error: unknown): boolean {
  return asRecord(error)?.trackerWsProtocolError === true
}

function createProtocolError(message: string, status: number | undefined): TrackerWsError {
  const error = createTrackerError(message, status) as TrackerWsError
  error.trackerWsProtocolError = true
  return error
}

/** The ticket names the signed-in person, so nothing may use the socket after that session. */
function isSessionOver(connection: Connection): boolean {
  return connection.sessionEpoch !== currentSessionEpoch()
}

function topicKey(region: SekaiRegion, eventId: number): string {
  return `${region}:${eventId}`
}

function parseMessage(data: unknown): Record<string, unknown> | null {
  if (typeof data !== "string") {
    return null
  }
  try {
    return asRecord(JSON.parse(data))
  } catch {
    return null
  }
}

function waitForOpen(socket: WebSocket, timeoutMs: number): Promise<void> {
  return new Promise((resolve, reject) => {
    const fail = (message: string) => {
      clearTimeout(timer)
      reject(new Error(message))
      socket.close()
    }
    const timer = setTimeout(() => fail("Tracker WebSocket connection timed out"), timeoutMs)
    socket.addEventListener("open", () => {
      clearTimeout(timer)
      resolve()
    })
    socket.addEventListener("error", () => fail("Tracker WebSocket connection failed"))
    socket.addEventListener("close", () => fail("Tracker WebSocket connection closed"))
  })
}

async function fetchTicket(ticketUrl: string): Promise<string> {
  const data = await fetchWithTimeout(
    ticketUrl,
    { timeoutMs: OPEN_TIMEOUT_MS, credentials: "include", cache: "no-store" },
    async (response) => {
      if (!response.ok) {
        throw await readTrackerError(response, "Tracker WebSocket ticket request")
      }
      return asRecord(await response.json())
    },
  )
  const ticket = data?.ticket
  if (typeof ticket !== "string" || ticket.trim() === "") {
    throw new Error("Tracker WebSocket ticket response is invalid")
  }
  return ticket
}
