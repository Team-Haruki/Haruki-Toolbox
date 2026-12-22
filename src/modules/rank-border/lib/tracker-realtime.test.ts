import { afterEach, beforeEach, describe, expect, jest, test } from "bun:test"
import type { RankBorderRealtimeHandler, RankBorderRealtimeSubscription } from "../api/tracker-socket"
import type { RankBorderRealtimeTopic } from "../api/tracker-transport"
import { createTrackerRealtime } from "./tracker-realtime"

type Attempt = {
  topic: RankBorderRealtimeTopic
  handler: RankBorderRealtimeHandler
  released: boolean
  accept: () => Promise<void>
  refuse: () => Promise<void>
}

const cn180 = { endpoint: "https://tracker.example", region: "cn", eventId: 180 } as const
const cn181 = { ...cn180, eventId: 181 }

const originalRandom = Math.random

async function flush() {
  for (let turn = 0; turn < 5; turn += 1) {
    await Promise.resolve()
  }
}

function createHarness() {
  const attempts: Attempt[] = []
  const versions: Array<number | null> = []
  let reconnected = 0
  let disconnected = 0
  const realtime = createTrackerRealtime({
    subscribe: (topic, handler) => new Promise<RankBorderRealtimeSubscription>((resolve, reject) => {
      const attempt: Attempt = {
        topic,
        handler,
        released: false,
        accept: () => {
          resolve({ online: { total: 9, topic: 2 }, unsubscribe: () => { attempt.released = true } })
          return flush()
        },
        refuse: () => {
          reject(new Error("refused"))
          return flush()
        },
      }
      attempts.push(attempt)
    }),
    onUpdated: (event) => versions.push(event.version),
    onReconnected: () => { reconnected += 1 },
    onDisconnected: () => { disconnected += 1 },
  })
  return {
    realtime,
    attempts,
    versions,
    get reconnected() { return reconnected },
    get disconnected() { return disconnected },
    push: (attempt: number, version: number) =>
      attempts[attempt]?.handler({ type: "updated", server: "cn", eventId: 180, timestamp: null, version }),
  }
}

beforeEach(() => {
  jest.useFakeTimers()
  // The middle of the jitter range: a pause lasts exactly as long as its base.
  Math.random = () => 0.5
})

afterEach(() => {
  Math.random = originalRandom
  jest.useRealTimers()
})

describe("tracker realtime", () => {
  test("follows one event and passes its pushes on", async () => {
    const harness = createHarness()
    harness.realtime.follow(cn180)
    expect(harness.realtime.state.value).toBe("connecting")
    await harness.attempts[0]?.accept()

    harness.push(0, 7)
    harness.attempts[0]?.handler({ type: "online", server: "cn", eventId: 180, online: { total: 10, topic: 3 } })

    expect(harness.realtime.state.value).toBe("ready")
    expect(harness.realtime.online.value).toEqual({ total: 10, topic: 3 })
    expect(harness.versions).toEqual([7])
    expect(harness.reconnected).toBe(0)
  })

  test("asking for the same event again keeps the subscription, made or being made", async () => {
    const harness = createHarness()
    harness.realtime.follow(cn180)
    harness.realtime.follow({ ...cn180 })
    await harness.attempts[0]?.accept()
    harness.realtime.follow({ ...cn180 })
    expect(harness.attempts).toHaveLength(1)
  })

  test("switching events during a pending subscription gives the late one back", async () => {
    const harness = createHarness()
    harness.realtime.follow(cn180)
    harness.realtime.follow(cn181)
    harness.realtime.follow(cn180)
    expect(harness.attempts.map((attempt) => attempt.topic.eventId)).toEqual([180, 181, 180])

    await harness.attempts[2]?.accept()
    await harness.attempts[0]?.accept()
    await harness.attempts[1]?.accept()

    // The first attempt was for the same event, but it is not the one in use.
    expect(harness.attempts.map((attempt) => attempt.released)).toEqual([true, true, false])
    harness.push(0, 1)
    harness.push(2, 3)
    expect(harness.versions).toEqual([3])
  })

  test("a lost connection is subscribed again after a pause, and the page catches up once", async () => {
    const harness = createHarness()
    harness.realtime.follow(cn180)
    await harness.attempts[0]?.accept()

    harness.attempts[0]?.handler({ type: "closed" })
    expect(harness.realtime.state.value).toBe("error")
    expect(harness.realtime.online.value).toBeNull()
    jest.advanceTimersByTime(999)
    expect(harness.attempts).toHaveLength(1)
    jest.advanceTimersByTime(1)
    expect(harness.attempts).toHaveLength(2)

    await harness.attempts[1]?.accept()
    expect(harness.realtime.state.value).toBe("ready")
    expect(harness.reconnected).toBe(1)
  })

  test("the pause doubles up to half a minute and starts over after a success", async () => {
    const harness = createHarness()
    harness.realtime.follow(cn180)
    for (const pause of [1_000, 2_000, 4_000, 8_000, 16_000, 30_000, 30_000]) {
      const count = harness.attempts.length
      await harness.attempts[count - 1]?.refuse()
      expect(harness.realtime.state.value).toBe("error")
      jest.advanceTimersByTime(pause - 1)
      expect(harness.attempts).toHaveLength(count)
      jest.advanceTimersByTime(1)
      expect(harness.attempts).toHaveLength(count + 1)
    }

    const last = harness.attempts.length - 1
    await harness.attempts[last]?.accept()
    harness.attempts[last]?.handler({ type: "closed" })
    jest.advanceTimersByTime(1_000)
    expect(harness.attempts).toHaveLength(last + 2)
  })

  test("reconnectNow skips the pause and never doubles an attempt", async () => {
    const harness = createHarness()
    harness.realtime.reconnectNow()
    harness.realtime.follow(cn180)
    harness.realtime.reconnectNow()
    expect(harness.attempts).toHaveLength(1)

    await harness.attempts[0]?.refuse()
    harness.realtime.reconnectNow()
    expect(harness.attempts).toHaveLength(2)
    jest.advanceTimersByTime(60_000)
    expect(harness.attempts).toHaveLength(2)
  })

  test("following nothing stops the reconnects", async () => {
    const harness = createHarness()
    harness.realtime.follow(cn180)
    await harness.attempts[0]?.refuse()
    harness.realtime.follow(null)
    jest.advanceTimersByTime(60_000)
    expect(harness.attempts).toHaveLength(1)
    expect(harness.realtime.state.value).toBe("closed")
  })

  test("leaving the page while a subscription is being made gives it back and starts nothing new", async () => {
    const harness = createHarness()
    harness.realtime.follow(cn180)
    harness.realtime.dispose()
    await harness.attempts[0]?.accept()
    expect(harness.attempts[0]?.released).toBe(true)

    harness.realtime.follow(cn181)
    harness.realtime.reconnectNow()
    jest.advanceTimersByTime(60_000)
    expect(harness.attempts).toHaveLength(1)
  })

  test("announced versions are forgotten whenever the subscription ends", async () => {
    const harness = createHarness()
    harness.realtime.follow(cn180)
    await harness.attempts[0]?.accept()
    const before = harness.disconnected
    harness.attempts[0]?.handler({ type: "closed" })
    expect(harness.disconnected).toBe(before + 1)
    harness.realtime.follow(cn181)
    expect(harness.disconnected).toBe(before + 2)
  })
})
