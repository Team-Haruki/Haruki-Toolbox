import "@/core/session/session-test-storage"
import { afterEach, beforeEach, describe, expect, jest, test } from "bun:test"
import { createPinia, setActivePinia } from "pinia"
import { clearLocalSession } from "@/core/session/local-session"
import type { RankBorderRealtimeEvent } from "./tracker-parse"
import { TrackerSocket } from "./tracker-socket"
import { installFakeTracker, settle } from "./tracker-socket-test-support"

const topic = { region: "cn", eventId: 180 } as const

let tracker: ReturnType<typeof installFakeTracker>

function useTracker(...options: Parameters<typeof installFakeTracker>) {
  tracker.restore()
  tracker = installFakeTracker(...options)
}

function createSocket() {
  return new TrackerSocket("wss://tracker.example/ws", "https://tracker.example/ws-ticket")
}

beforeEach(() => {
  setActivePinia(createPinia())
  jest.useFakeTimers()
  tracker = installFakeTracker()
})

afterEach(() => {
  tracker.restore()
  jest.useRealTimers()
})

describe("tracker socket", () => {
  test("a subscriber hears the pushes of its own event, on a ticketed socket", async () => {
    const events: RankBorderRealtimeEvent[] = []
    const subscription = await createSocket().subscribe(topic, (event) => events.push(event))

    expect(tracker.sockets[0]?.url).toBe("wss://tracker.example/ws?ticket=ticket-1")
    expect(subscription.online).toEqual({ total: 1, topic: 1 })

    tracker.sockets[0]?.push({ type: "updated", server: "cn", eventId: 180, timestamp: 1_700_000_000, version: 77 })
    tracker.sockets[0]?.push({ type: "updated", server: "cn", eventId: 181, timestamp: 1_700_000_000, version: 78 })
    subscription.unsubscribe()
    tracker.sockets[0]?.push({ type: "updated", server: "cn", eventId: 180, timestamp: 1_700_000_010, version: 79 })

    expect(events).toEqual([{ type: "updated", server: "cn", eventId: 180, timestamp: 1_700_000_000, version: 77 }])
  })

  test("gives a topic up only when its last subscriber leaves", async () => {
    const socket = createSocket()
    const older = await socket.subscribe(topic, () => {})
    const newer = await socket.subscribe(topic, () => {})

    older.unsubscribe()
    expect(tracker.controls).toEqual(["subscribe", "subscribe"])
    newer.unsubscribe()
    newer.unsubscribe()
    expect(tracker.controls).toEqual(["subscribe", "subscribe", "unsubscribe"])
  })

  test("a lost connection tells its subscribers, fails what is waiting, and the next use dials again", async () => {
    useTracker({ answer: (message) => (message.path ? undefined : { ok: true, data: {} }) })
    const socket = createSocket()
    const events: RankBorderRealtimeEvent[] = []
    const subscription = await socket.subscribe(topic, (event) => events.push(event))
    const waiting = socket.request("/private").catch((error: Error) => error.message)
    await settle()

    tracker.sockets[0]?.drop()

    expect(events).toEqual([{ type: "closed" }])
    expect(await waiting).toBe("Tracker WebSocket connection closed")

    await socket.subscribe(topic, () => {})
    expect(tracker.sockets).toHaveLength(2)
    // The old subscription died with its socket and must not end the new one.
    subscription.unsubscribe()
    expect(tracker.sockets[1]?.sent.map((message) => message.type)).toEqual(["subscribe"])
  })

  test("closes the socket once nothing has used it for a while", async () => {
    const socket = createSocket()
    const subscription = await socket.subscribe(topic, () => {})
    jest.advanceTimersByTime(10 * 60_000)
    expect(tracker.sockets[0]?.readyState).toBe(1)

    subscription.unsubscribe()
    jest.advanceTimersByTime(20_000)
    const again = await socket.subscribe(topic, () => {})
    expect(tracker.sockets).toHaveLength(1)

    again.unsubscribe()
    jest.advanceTimersByTime(30_000)
    expect(tracker.sockets[0]?.readyState).toBe(3)
  })

  test("the socket of a session that ended is closed at once and never reused", async () => {
    const socket = createSocket()
    const subscription = await socket.subscribe(topic, () => {})
    clearLocalSession()
    subscription.unsubscribe()
    expect(tracker.sockets[0]?.readyState).toBe(3)

    await socket.request("/private")
    clearLocalSession()
    await socket.request("/private")
    expect(tracker.sockets).toHaveLength(3)
    expect(tracker.sockets[1]?.readyState).toBe(3)
  })

  test("the ticket counts against the time to open", async () => {
    useTracker({
      ticket: (init) => new Promise((_, reject) => {
        init?.signal?.addEventListener("abort", () => reject(init.signal?.reason))
      }),
    })
    const failure = createSocket().subscribe(topic, () => {}).catch((error: Error) => error.name)
    jest.advanceTimersByTime(10_000)
    expect(await failure).toBe("TimeoutError")
    expect(tracker.sockets).toHaveLength(0)
  })

  test("a handshake that never finishes is given up, and a later try starts over", async () => {
    useTracker({ autoOpen: false })
    const socket = createSocket()
    const failure = socket.subscribe(topic, () => {}).catch((error: Error) => error.message)
    await settle()
    jest.advanceTimersByTime(10_000)
    expect(await failure).toBe("Tracker WebSocket connection timed out")

    const second = socket.subscribe(topic, () => {})
    await settle()
    tracker.sockets[1]?.open()
    expect(await second).toMatchObject({ online: { total: 1, topic: 1 } })
  })

  test("a request the tracker never answers fails after its limit, and the next one gets a new socket", async () => {
    let silent = true
    useTracker({ answer: () => (silent ? undefined : { ok: true, data: "answer" }) })
    const socket = createSocket()
    const failure = socket.request("/private").catch((error: Error) => error.message)
    await settle()
    jest.advanceTimersByTime(15_000)
    expect(await failure).toBe("Tracker WebSocket request timed out")
    expect(tracker.sockets[0]?.readyState).toBe(3)

    silent = false
    expect(await socket.request("/private")).toBe("answer")
    expect(tracker.sockets).toHaveLength(2)
  })

  test("one slow answer does not end a socket on which pushes go on arriving", async () => {
    useTracker({ answer: (message) => (message.path ? undefined : { ok: true, data: {} }) })
    const socket = createSocket()
    const events: RankBorderRealtimeEvent[] = []
    await socket.subscribe(topic, (event) => events.push(event))
    const failure = socket.request("/private").catch((error: Error) => error.message)
    await settle()
    jest.advanceTimersByTime(10_000)
    tracker.sockets[0]?.push({ type: "updated", server: "cn", eventId: 180, timestamp: 1_700_000_000, version: 77 })
    jest.advanceTimersByTime(5_000)

    expect(await failure).toBe("Tracker WebSocket request timed out")
    expect(tracker.sockets[0]?.readyState).toBe(1)
    expect(events.map((event) => event.type)).toEqual(["updated"])
  })

  test("a subscribed socket gone silent is asked for a sign of life, and ended without one", async () => {
    let silent = false
    useTracker({ answer: () => (silent ? undefined : { ok: true, data: {} }) })
    const events: RankBorderRealtimeEvent[] = []
    await createSocket().subscribe(topic, (event) => events.push(event))
    const pings = () => tracker.sockets[0]?.sent.filter((message) => message.type === "ping").length

    jest.advanceTimersByTime(20_000)
    tracker.sockets[0]?.push({ type: "online", server: "cn", eventId: 180, online: { total: 2, topic: 2 } })
    jest.advanceTimersByTime(29_000)
    expect(pings()).toBe(0)
    jest.advanceTimersByTime(1_000)
    expect(pings()).toBe(1)
    jest.advanceTimersByTime(60_000)
    expect(pings()).toBe(3)
    expect(tracker.sockets[0]?.readyState).toBe(1)

    silent = true
    jest.advanceTimersByTime(45_000)
    expect(tracker.sockets[0]?.readyState).toBe(3)
    expect(events.map((event) => event.type)).toEqual(["online", "closed"])
  })

  test("a session that begins while a socket opens for the last one gets its own", async () => {
    const tickets: Array<(ticket: string) => void> = []
    useTracker({
      ticket: () => new Promise((resolve) => {
        tickets.push((ticket) => resolve(Response.json({ ticket })))
      }),
    })
    const socket = createSocket()
    const old = socket.request("/old").catch((error: Error) => error.message)
    await settle()
    clearLocalSession()
    const current = socket.request("/new")
    await settle()
    expect(tickets).toHaveLength(2)

    tickets[1]?.("new")
    await current
    tickets[0]?.("old")
    expect(await old).toBe("The session ended while the tracker WebSocket was opening")
    expect(tracker.sockets.map((opened) => [opened.url.split("ticket=")[1], opened.readyState, opened.sent.map((message) => message.path)]))
      .toEqual([["new", 1, ["/new"]], ["old", 3, []]])
    // The late failure does not touch the connection in use.
    await socket.request("/again")
    expect(tracker.sockets).toHaveLength(2)
  })
})
