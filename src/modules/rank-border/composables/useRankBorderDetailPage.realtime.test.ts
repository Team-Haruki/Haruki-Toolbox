import "@/core/session/session-test-storage"
import { afterEach, beforeEach, expect, jest, test } from "bun:test"
import { createPinia, setActivePinia } from "pinia"
import { computed, effectScope, type EffectScope } from "vue"
import { useUserStore } from "@/shared/stores/user"
import { installFakeTracker, settle } from "../api/tracker-socket-test-support"
import type { RankBorderDetailParams } from "../lib/detail-link"
import { TRACKER_TIME, trackerSeat } from "../lib/overview-test-support"
import { useRankBorderDetailPage } from "./useRankBorderDetailPage"

let requests: string[] = []
/** While set, target reads wait for it. */
let held: Promise<void> | null = null
let score = 100
let tracker: ReturnType<typeof installFakeTracker>
let scope: EffectScope
let endpoints = 0

const targetReads = () => requests.filter((url) => url.includes("/details/user/")).length

async function answerRest(url: string): Promise<Response> {
  requests.push(url)
  if (!url.includes("/details/user/")) {
    return Response.json({})
  }
  await held
  const point = { rank: 5, userId: "a", score, timestamp: TRACKER_TIME + score }
  return Response.json({ current: trackerSeat(point), playerTrace: [point] })
}

function openPage() {
  endpoints += 1
  const params = computed<RankBorderDetailParams>(() => ({
    region: "cn",
    eventId: 180,
    mode: "normal",
    worldBloomCharacterId: null,
    intervalSeconds: 3600,
    target: { kind: "user", userId: "a" },
  }))
  return scope.run(() => useRankBorderDetailPage(params, `https://detail-${endpoints}.example`))!
}

async function pass(ms: number) {
  for (let left = ms; left > 0; left -= 1_000) {
    jest.advanceTimersByTime(Math.min(1_000, left))
    await settle()
  }
}

/** Holds the target reads back until the returned function is called. */
function holdTargetReads() {
  let release = () => {}
  held = new Promise<void>((resolve) => {
    release = resolve
  })
  return () => {
    held = null
    release()
  }
}

/** Leaves the page while a read is under way, then lets that read finish. */
async function leaveDuringRead(read: () => void) {
  const release = holdTargetReads()
  read()
  await settle()
  const seen = requests.length
  scope.stop()
  release()
  await settle()
  return seen
}

beforeEach(() => {
  setActivePinia(createPinia())
  jest.useFakeTimers({ now: (TRACKER_TIME + 100) * 1000 })
  requests = []
  held = null
  score = 100
  scope = effectScope()
  tracker = installFakeTracker({ rest: answerRest })
})

afterEach(() => {
  scope.stop()
  tracker.restore()
  jest.useRealTimers()
})

test("signed in: a push with newer data is read, an old one is not", async () => {
  useUserStore().setSessionStatus("signed-in")
  const page = openPage()
  await settle(60)
  expect(page.current.value?.score).toBe(100)
  expect(tracker.controls).toEqual(["subscribe"])
  const seen = targetReads()
  const push = (timestamp: number) =>
    tracker.sockets[0]?.push({ type: "updated", server: "cn", eventId: 180, timestamp, version: timestamp })

  push(TRACKER_TIME + 100)
  await settle(60)
  expect(targetReads()).toBe(seen)

  score = 150
  push(TRACKER_TIME + 150)
  await settle(60)
  expect(page.current.value?.score).toBe(150)
  expect(page.activeTrace.value.map((point) => point.score)).toEqual([100, 150])
})

test.each([
  ["a push", "signed-in", () => {
    tracker.sockets[0]?.push({ type: "updated", server: "cn", eventId: 180, timestamp: TRACKER_TIME + 100, version: 9 })
  }],
  ["a poll", "signed-out", () => jest.advanceTimersByTime(10_000)],
] as const)("%s during the first load does not leave the page loading", async (_name, status, interrupt) => {
  useUserStore().setSessionStatus(status)
  const release = holdTargetReads()
  const page = openPage()
  await settle()
  expect(page.loading.value).toBe(true)

  interrupt()
  await settle()
  expect(targetReads()).toBe(2)
  // There is still nothing to show.
  expect(page.loading.value).toBe(true)
  release()
  await settle(60)

  expect(page.current.value?.score).toBe(100)
  expect(page.loading.value).toBe(false)
})

test("signed in: leaving during a read neither subscribes again nor polls", async () => {
  useUserStore().setSessionStatus("signed-in")
  openPage()
  await settle(60)
  const seen = await leaveDuringRead(() => {
    tracker.sockets[0]?.push({ type: "updated", server: "cn", eventId: 180, timestamp: TRACKER_TIME + 500, version: 9 })
  })
  await pass(120_000)

  expect(requests).toHaveLength(seen)
  expect(tracker.controls).toEqual(["subscribe", "unsubscribe"])
  expect(tracker.sockets[0]?.readyState).toBe(3)
})

test("signed out: polls while the page is open and stops when it is left during a poll", async () => {
  useUserStore().setSessionStatus("signed-out")
  openPage()
  await settle(60)
  const first = targetReads()
  await pass(12_000)
  expect(targetReads()).toBeGreaterThan(first)

  const seen = await leaveDuringRead(() => jest.advanceTimersByTime(10_000))
  await pass(120_000)

  expect(requests).toHaveLength(seen)
  expect(tracker.sockets).toHaveLength(0)
})
