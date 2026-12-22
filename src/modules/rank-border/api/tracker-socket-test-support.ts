type SocketMessage = { id: string; type?: string; path?: string; server?: string; eventId?: number }

export type FakeTrackerSocket = EventTarget & {
  readyState: number
  url: string
  sent: SocketMessage[]
  open: () => void
  push: (message: unknown) => void
  /** The connection drops, as after a tracker restart. */
  drop: () => void
}

/**
 * Stands in for the tracker's WebSocket: `fetch` issues the ticket (and hands
 * everything else to `rest`), and every socket opens by itself and accepts
 * each message, unless told otherwise.
 */
export function installFakeTracker(options: {
  autoOpen?: boolean
  /** The answer to a message; undefined leaves it unanswered. */
  answer?: (message: SocketMessage) => Record<string, unknown> | undefined
  ticket?: (init: RequestInit | undefined) => Response | Promise<Response>
  rest?: (url: string, init: RequestInit | undefined) => Response | Promise<Response>
} = {}) {
  const originalFetch = globalThis.fetch
  const originalWebSocket = globalThis.WebSocket
  const sockets: FakeTrackerSocket[] = []
  const answer = options.answer ?? (() => ({ ok: true, data: { total: 1, topic: 1 } }))

  class FakeWebSocket extends EventTarget {
    static readonly CONNECTING = 0
    static readonly OPEN = 1
    static readonly CLOSING = 2
    static readonly CLOSED = 3
    readyState: number = FakeWebSocket.CONNECTING
    readonly sent: SocketMessage[] = []
    readonly url: string

    constructor(url: string) {
      super()
      this.url = url
      sockets.push(this)
      if (options.autoOpen !== false) {
        queueMicrotask(() => this.open())
      }
    }

    open() {
      if (this.readyState === FakeWebSocket.CONNECTING) {
        this.readyState = FakeWebSocket.OPEN
        this.dispatchEvent(new Event("open"))
      }
    }

    send(payload: string) {
      const message = JSON.parse(payload) as SocketMessage
      this.sent.push(message)
      const reply = answer(message)
      if (reply) {
        this.push({ id: message.id, ...reply })
      }
    }

    push(message: unknown) {
      this.dispatchEvent(new MessageEvent("message", { data: JSON.stringify(message) }))
    }

    close() {
      if (this.readyState < FakeWebSocket.CLOSING) {
        this.readyState = FakeWebSocket.CLOSED
        this.dispatchEvent(new Event("close"))
      }
    }

    drop() {
      this.close()
    }
  }

  globalThis.WebSocket = FakeWebSocket as unknown as typeof WebSocket
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input)
    if (url.endsWith("/ws-ticket")) {
      return options.ticket ? options.ticket(init) : Response.json({ ticket: "ticket-1" })
    }
    return options.rest ? options.rest(url, init) : new Response("unexpected request", { status: 500 })
  }) as typeof fetch

  return {
    sockets,
    /** What was asked for on every socket, in order; the signs of life asked for in between do not count. */
    get controls() {
      return sockets.flatMap((socket) => socket.sent.map((message) => message.type)).filter((type) => type !== "ping")
    },
    restore() {
      globalThis.fetch = originalFetch
      globalThis.WebSocket = originalWebSocket
    },
  }
}

/** Lets pending promise callbacks run without touching the (fake) clock. */
export async function settle(turns = 25) {
  for (let turn = 0; turn < turns; turn += 1) {
    await Promise.resolve()
  }
}
