import "@/core/session/session-test-storage"
import { afterEach, beforeEach, describe, expect, jest, test } from "bun:test"
import { createPinia, setActivePinia } from "pinia"
import { computed, effectScope, ref, watch, type EffectScope } from "vue"
import { useUserStore } from "@/shared/stores/user"
import type { SekaiRegion } from "@/types"
import { installFakeTracker, settle } from "../api/tracker-socket-test-support"
import { trackerGrowth, trackerSeat } from "../lib/overview-test-support"
import type { RankBorderMode } from "../lib/rank-border"
import { useRankBorderLive } from "./useRankBorderLive"

const NOW = 1_700_000_000
const MINUTE = 60_000

/** Holds the tracker's REST answers back until `release()`. */
let gate: { promise: Promise<void>; release: () => void } | null = null
/** The score of the first seat, by event. */
let scores: Record<string, number> = {}
let requests: string[] = []
let tracker: ReturnType<typeof installFakeTracker>
/** The socket stays open and says nothing more. */
let silent = false
let scope: EffectScope
let endpoints = 0
/** Events the tracker has nothing about yet. */
const emptyEvents = new Set<string>()

/** One overview read is four part requests; the board part stands for all of them. */
const boardReads = () => requests.filter((url) => url.includes("/top100?")).length

function holdAnswers() {
  let release = () => {}
  const promise = new Promise<void>((resolve) => {
    release = resolve
  })
  gate = { promise, release: () => { gate = null; release() } }
  return gate
}

async function answerRest(url: string, init: RequestInit | undefined): Promise<Response> {
  requests.push(url)
  if (gate) {
    const { signal } = init ?? {}
    await Promise.race([
      gate.promise,
      new Promise((_, reject) => signal?.addEventListener("abort", () => reject(signal.reason))),
    ])
  }
  const event = /events\/\w+\/(\d+)\//.exec(url)?.[1] ?? ""
  const score = scores[event] ?? 0
  if (emptyEvents.has(event)) {
    return Response.json({ topRankings: [], borderLines: [], topPlayerGrowths: [], status: { status: 0, timestamp: Date.now() / 1000 } })
  }
  if (url.includes("/top100?")) {
    return Response.json({ topRankings: [trackerSeat({ rank: 1, userId: `player-${event}`, score, timestamp: Date.now() / 1000 })] })
  }
  if (url.includes("/borders?")) {
    return Response.json({ borderLines: [{ rank: 200, score: score / 10, timestamp: Date.now() / 1000 }] })
  }
  if (url.includes("/growth?")) {
    return Response.json({ topPlayerGrowths: [trackerGrowth({ rank: 1, userId: `player-${event}`, growth: 60 })], intervalSeconds: 3600 })
  }
  return Response.json({ status: { status: 0, timestamp: Date.now() / 1000 } })
}

function openPage(eventId = 180, endpoint = `https://live-${++endpoints}.example`) {
  const refs = {
    region: ref<SekaiRegion>("cn"),
    mode: ref<RankBorderMode>("normal"),
    eventId: ref(eventId),
    chapter: ref(0),
    interval: ref(3600),
    playbackAt: ref<number | null>(null),
    now: ref(NOW),
  }
  const live = scope.run(() => useRankBorderLive({
    selectedRegion: refs.region,
    mode: refs.mode,
    selectedEventIdNumber: computed(() => refs.eventId.value),
    selectedWorldBloomCharacterIdNumber: computed(() => refs.chapter.value),
    selectedIntervalSeconds: computed(() => refs.interval.value),
    playbackAt: refs.playbackAt,
    nowSecond: refs.now,
    selectedActivityEndAt: computed(() => null),
  }, endpoint))!
  const firstRow = () => live.top100Rows.value[0]!
  return { live, refs, firstRow }
}

/** Lets time pass in steps, with the callbacks of each step before the next. */
async function pass(ms: number) {
  for (let left = ms; left > 0; left -= 1_000) {
    jest.advanceTimersByTime(Math.min(1_000, left))
    await settle()
  }
}

beforeEach(() => {
  setActivePinia(createPinia())
  jest.useFakeTimers({ now: NOW * 1000 })
  requests = []
  scores = { 180: 1_000, 181: 5_000 }
  gate = null
  silent = false
  scope = effectScope()
  tracker = installFakeTracker({
    rest: answerRest,
    answer: () => (silent ? undefined : { ok: true, data: { total: 1, topic: 1 } }),
  })
})

afterEach(() => {
  scope.stop()
  tracker.restore()
  jest.useRealTimers()
})

describe("signed out", () => {
  beforeEach(() => useUserStore().setSessionStatus("signed-out"))

  test("the first read fills the rows, and polls follow without a socket", async () => {
    const { live, firstRow } = openPage()
    await settle()

    expect(firstRow()).toMatchObject({ rank: 1, score: 1_000, displayGrowth: 60, scoreChanged: false })
    expect(live.segmentRows.value).toMatchObject([{ rank: 200, score: 100 }])
    expect(live.liveRefreshing.value).toBe(false)
    expect(tracker.sockets).toHaveLength(0)

    scores[180] = 1_200
    await pass(20_000)
    expect(boardReads()).toBeGreaterThan(1)
    expect(firstRow()).toMatchObject({ score: 1_200 })
  })

  test("tells an answer that is on its way from an event nobody has played yet", async () => {
    const held = holdAnswers()
    const { live, refs } = openPage()
    await settle()
    expect(live.awaitingFirstAnswer.value).toBe(true)
    held.release()
    await settle()
    expect(live.hasTop100Data.value).toBe(true)
    expect(live.awaitingFirstAnswer.value).toBe(false)

    emptyEvents.add("182")
    const next = holdAnswers()
    refs.eventId.value = 182
    await settle()
    expect(live.awaitingFirstAnswer.value).toBe(true)
    next.release()
    await settle()
    expect(live.hasTop100Data.value).toBe(false)
    expect(live.awaitingFirstAnswer.value).toBe(false)

    refs.eventId.value = 0
    await settle()
    expect(live.awaitingFirstAnswer.value).toBe(false)
  })

  test("a new score is marked once and the mark goes away", async () => {
    const { live, firstRow } = openPage()
    await settle()
    scores[180] = 1_200
    await live.refreshData()
    expect(firstRow().scoreChanged).toBe(true)
    await pass(3_000)
    expect(firstRow()).toMatchObject({ score: 1_200, scoreChanged: false })
  })

  test("coming back shows the remembered ranking until the new one is there, without marks", async () => {
    const endpoint = "https://live-remembered.example"
    openPage(180, endpoint)
    await settle()
    scope.stop()
    await pass(20_000)

    scores[180] = 2_000
    scope = effectScope()
    const held = holdAnswers()
    const { firstRow } = openPage(180, endpoint)
    await settle()
    expect(firstRow()).toMatchObject({ score: 1_000, scoreChanged: false })
    held.release()
    await settle()
    expect(firstRow()).toMatchObject({ score: 2_000, scoreChanged: false })
  })

  test("switching the event while a read is under way never shows the old event", async () => {
    const held = holdAnswers()
    const { refs, firstRow } = openPage(180)
    const shown: string[] = []
    scope.run(() => watch(() => firstRow().key, (key) => shown.push(key), { flush: "sync" }))
    await settle()
    expect(boardReads()).toBe(1)

    refs.eventId.value = 181
    await settle()
    expect(firstRow().detail).toBeNull()
    held.release()
    await settle(50)

    expect(firstRow()).toMatchObject({ key: "user:player-181", score: 5_000 })
    expect(shown).toEqual(["user:player-181"])
    expect(requests.filter((url) => url.includes("/top100?")).map((url) => /\/(18\d)\//.exec(url)?.[1])).toEqual(["180", "181"])
  })

  test("a replay is read once and not polled", async () => {
    const { refs } = openPage()
    await settle()
    refs.playbackAt.value = NOW - 3_600
    await settle()
    expect(requests.at(-1)).toContain(`at=${NOW - 3_600}`)
    const seen = requests.length
    await pass(MINUTE)
    expect(requests).toHaveLength(seen)
  })

  test("leaving during a read ends the polling", async () => {
    const held = holdAnswers()
    openPage()
    await settle()
    const seen = requests.length

    scope.stop()
    held.release()
    await settle()
    await pass(2 * MINUTE)

    expect(requests).toHaveLength(seen)
    expect(tracker.sockets).toHaveLength(0)
  })
})

describe("signed in", () => {
  beforeEach(() => useUserStore().setSessionStatus("signed-in"))

  const push = (version: number) =>
    tracker.sockets.at(-1)?.push({ type: "updated", server: "cn", eventId: 180, timestamp: Date.now() / 1000, version })

  test("reads on a push, by its version, and does not poll", async () => {
    const { live, firstRow } = openPage()
    await settle()
    expect(live.trackerStatusTone.value).toBe("live")
    expect(boardReads()).toBe(1)
    await pass(MINUTE)
    expect(boardReads()).toBe(1)

    scores[180] = 1_300
    push(77)
    await settle()
    expect(firstRow().score).toBe(1_300)
    expect(requests.filter((url) => url.includes("v=77"))).toHaveLength(3)
  })

  test("subscribes again after the connection drops, and catches up", async () => {
    const { firstRow, live } = openPage()
    await settle()
    scores[180] = 1_400
    tracker.sockets[0]?.drop()
    await settle()
    expect(live.trackerStatusTone.value).toBe("amber")

    await pass(3_000)

    expect(tracker.sockets).toHaveLength(2)
    expect(tracker.controls).toEqual(["subscribe", "subscribe"])
    expect(live.trackerStatusTone.value).toBe("live")
    expect(firstRow().score).toBe(1_400)
  })

  test("a connection that goes silent without closing is replaced, and the page catches up", async () => {
    const { firstRow, live } = openPage()
    await settle()
    scores[180] = 1_400
    silent = true
    await pass(45_000)
    silent = false
    await pass(5_000)

    expect(tracker.sockets.map((socket) => socket.readyState)).toEqual([3, 1])
    expect(live.trackerStatusTone.value).toBe("live")
    expect(firstRow().score).toBe(1_400)
  })

  test("switching the board keeps the subscription, switching the event moves it", async () => {
    const { refs } = openPage()
    await settle()
    refs.mode.value = "world_bloom"
    refs.chapter.value = 21
    await settle()
    expect(requests.at(-1)).toContain("/world-bloom/21/")
    expect(tracker.controls).toEqual(["subscribe"])

    refs.eventId.value = 181
    await settle()
    expect(tracker.controls).toEqual(["subscribe", "unsubscribe", "subscribe"])
  })

  test("leaving during a read neither subscribes again nor polls, and lets the socket go", async () => {
    const { live } = openPage()
    await settle()
    const held = holdAnswers()
    void live.refreshData()
    await settle()
    const seen = requests.length

    scope.stop()
    held.release()
    await settle()
    expect(tracker.controls).toEqual(["subscribe", "unsubscribe"])
    await pass(2 * MINUTE)

    expect(tracker.controls).toEqual(["subscribe", "unsubscribe"])
    expect(requests).toHaveLength(seen)
    expect(tracker.sockets).toHaveLength(1)
    expect(tracker.sockets[0]?.readyState).toBe(3)
  })

  test("leaving before the subscription is there gives it back", async () => {
    openPage()
    scope.stop()
    await settle()
    expect(tracker.controls).toEqual(["subscribe", "unsubscribe"])
    await pass(2 * MINUTE)
    expect(tracker.sockets).toHaveLength(1)
  })
})

test("the session arriving late turns the poll into a subscription", async () => {
  const user = useUserStore()
  user.setSessionStatus("checking")
  const { live, firstRow } = openPage()
  await settle()
  // The ranking does not wait for the session.
  expect(firstRow().score).toBe(1_000)
  expect(tracker.sockets).toHaveLength(0)

  user.setSessionStatus("signed-in")
  await settle()
  expect(live.trackerStatusTone.value).toBe("live")
  await pass(5_000)
  const seen = boardReads()
  await pass(MINUTE)
  expect(boardReads()).toBe(seen)

  user.setSessionStatus("signed-out")
  await settle()
  expect(tracker.controls).toEqual(["subscribe", "unsubscribe"])
  await pass(MINUTE)
  expect(boardReads()).toBeGreaterThan(seen)
})
