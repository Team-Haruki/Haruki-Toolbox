import { afterEach, beforeEach, describe, expect, it, jest } from "bun:test"
import type { RecommendOptions } from "haruki-sekai-deck-recommend-cpp"
import {
  DeckRecommendEngineReleasedError,
  disposeDeckRecommendWorkerPool,
  ensureDeckRecommendWorkerPool,
  getDeckRecommendWorkerPoolSize,
  preloadDeckRecommendWorkerData,
  recommendOnDeckRecommendWorker,
} from "./recommend-worker-client"
import type { DeckRecommendWorkerDataSource, DeckRecommendWorkerEvent, DeckRecommendWorkerRequest } from "./worker-protocol"

/** Answers start-up, data loads and disposal by itself; a test answers the searches. */
class FakeWorker extends EventTarget {
  static all: FakeWorker[] = []
  requests: DeckRecommendWorkerRequest[] = []
  terminated = false

  constructor() {
    super()
    FakeWorker.all.push(this)
  }

  postMessage(request: DeckRecommendWorkerRequest) {
    this.requests.push(request)
    const { requestId } = request
    if (request.type === "preload") {
      this.emit({ type: "ready", requestId, elapsedMs: 0 })
    } else if (request.type === "load-data") {
      this.emit({ type: "data-loaded", requestId, elapsedMs: 0, cacheHit: false })
    } else if (request.type === "dispose") {
      this.emit({ type: "disposed", requestId })
    }
  }

  emit(event: DeckRecommendWorkerEvent) {
    this.dispatchEvent(new MessageEvent("message", { data: event }))
  }

  terminate() {
    this.terminated = true
  }

  get searchId() {
    return this.requests.filter((request) => request.type === "recommend").at(-1)?.requestId ?? ""
  }
}

const source: DeckRecommendWorkerDataSource = {
  region: "jp",
  masterVersion: "1",
  masterFileNames: ["cards"],
  musicMetasKey: "1",
  honorRegion: "jp",
  honorMasterVersion: "1",
}
const originalWorker = globalThis.Worker

beforeEach(() => {
  FakeWorker.all = []
  globalThis.Worker = FakeWorker as unknown as typeof Worker
})

afterEach(async () => {
  await disposeDeckRecommendWorkerPool()
  globalThis.Worker = originalWorker
  jest.useRealTimers()
})

function search(timeoutMs = 15_000) {
  const running = recommendOnDeckRecommendWorker(0, { data: source, options: { timeout_ms: timeoutMs } as RecommendOptions })
  const settled = running.then(() => "done", (error: Error) => error.message)
  return { running, settled }
}

async function openPool() {
  await preloadDeckRecommendWorkerData(source, 1)
  const [worker] = FakeWorker.all
  if (!worker) {
    throw new Error("no worker was started")
  }
  return worker
}

describe("a broken engine", () => {
  const breakages: [string, (worker: FakeWorker) => void][] = [
    ["traps", (worker) => worker.emit({ type: "error", requestId: worker.searchId, message: "unreachable", fatal: true })],
    ["dies with an uncaught error", (worker) => worker.dispatchEvent(Object.assign(new Event("error"), { message: "boom" }))],
    ["answers with something unreadable", (worker) => worker.dispatchEvent(new Event("messageerror"))],
    ["could not read a request", (worker) => worker.emit({ type: "error", requestId: "worker", message: "worker failed" })],
  ]

  it.each(breakages)("that %s leaves the pool and fails every request it held", async (_name, breakEngine) => {
    const worker = await openPool()
    const first = search()
    const second = search()
    breakEngine(worker)

    expect(await first.settled).toMatch(/worker failed/i)
    expect(await second.settled).toMatch(/worker failed/i)
    expect(worker.terminated).toBe(true)
    expect(getDeckRecommendWorkerPoolSize()).toBe(0)

    // The next run loads its data into a new engine.
    await preloadDeckRecommendWorkerData(source, 1)
    expect(FakeWorker.all).toHaveLength(2)
    expect(FakeWorker.all[1]?.requests.map((request) => request.type)).toEqual(["preload", "load-data"])
  })

  it("that never answers is given up on, long after the search should have ended", async () => {
    const worker = await openPool()
    jest.useFakeTimers()
    const { settled } = search(60_000)
    jest.advanceTimersByTime(5 * 60_000)
    expect(worker.terminated).toBe(false)
    jest.advanceTimersByTime(5 * 60_000)
    expect(await settled).toMatch(/timed out/)
    expect(worker.terminated).toBe(true)
    expect(getDeckRecommendWorkerPoolSize()).toBe(0)
  })
})

it("keeps an engine that only refused a search", async () => {
  const worker = await openPool()
  const { settled } = search()
  worker.emit({ type: "error", requestId: worker.searchId, message: "Cannot recommend any deck in 3 cards", fatal: false })

  expect(await settled).toBe("Cannot recommend any deck in 3 cards")
  expect(worker.terminated).toBe(false)
  await preloadDeckRecommendWorkerData(source, 1)
  expect(FakeWorker.all).toHaveLength(1)
})

it("ends a search whose page was left, and says so", async () => {
  await openPool()
  const { running } = search()
  const outcome = running.catch((error: unknown) => error)
  await disposeDeckRecommendWorkerPool()
  expect(await outcome).toBeInstanceOf(DeckRecommendEngineReleasedError)
})

it("resizes to the asked number of engines but spares one that is searching", async () => {
  await ensureDeckRecommendWorkerPool(3)
  expect(getDeckRecommendWorkerPoolSize()).toBe(3)
  const busy = recommendOnDeckRecommendWorker(2, { data: source, options: {} as RecommendOptions }).catch(() => undefined)
  await ensureDeckRecommendWorkerPool(1)
  expect(FakeWorker.all.map((worker) => worker.terminated)).toEqual([false, true, false])
  await disposeDeckRecommendWorkerPool()
  await busy
})
