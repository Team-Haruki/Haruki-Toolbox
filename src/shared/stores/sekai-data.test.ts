import { afterAll, beforeEach, describe, expect, test } from "bun:test"
import { createPinia, setActivePinia } from "pinia"
import { testIndexedDb } from "@/lib/idb-test-support"
import type { SekaiDataWorkerRequest } from "@/shared/sekai/worker-protocol"
import { useSekaiDataStore } from "./sekai-data"

type EnsureRequest = Extract<SekaiDataWorkerRequest, { type: "ensure-region" }>

let posted: EnsureRequest[] = []
let answer: (data: unknown) => void = () => {}
let breakWorker: () => void = () => {}

class FakeWorker {
  addEventListener(type: string, listener: (event: { data?: unknown; message?: string }) => void) {
    if (type === "message") {
      answer = (data) => listener({ data })
    } else if (type === "error") {
      breakWorker = () => listener({ message: "over" })
    }
  }

  postMessage(request: EnsureRequest) {
    posted.push(request)
  }

  terminate() {}
}

const before = { Worker: globalThis.Worker }
Object.assign(globalThis, { Worker: FakeWorker })

afterAll(() => {
  // The client keeps its worker until it breaks: the next file gets its own.
  breakWorker()
  testIndexedDb.remove()
  Object.assign(globalThis, before)
})

beforeEach(() => {
  posted = []
  testIndexedDb.install()
  setActivePinia(createPinia())
})

const settle = () => new Promise((resolve) => setTimeout(resolve, 5))

function done(request: EnsureRequest | undefined, patch: Record<string, unknown> = {}) {
  answer({
    type: "done",
    requestId: request?.requestId,
    region: request?.region,
    cacheHit: false,
    dataVersion: "1",
    cdnVersion: null,
    displayVersion: "1",
    fetchVersion: "1",
    files: request?.files ?? [],
    musicMetasUpdatedAt: null,
    musicMetasChecked: request?.musicMetas ?? false,
    updatedAt: 1,
    ...patch,
  })
}

/** Starts a request and tells whether it is over. */
function ensure(files: string[], options: { force?: boolean; musicMetas?: boolean } = {}) {
  const request = { over: false, error: null as unknown }
  useSekaiDataStore().ensureRegionData("jp", { files, musicMetas: false, ...options }).then(
    () => { request.over = true },
    (error: unknown) => { request.over = true; request.error = error },
  )
  return request
}

describe("requests for a region's master data", () => {
  test("run side by side, each over as soon as its own files are there", async () => {
    const big = ensure(["cards"])
    const small = ensure(["events"])
    await settle()
    expect(posted.map((request) => request.files)).toEqual([["cards"], ["events"]])

    done(posted[1])
    await settle()
    expect([big.over, small.over]).toEqual([false, true])
    expect(useSekaiDataStore().regionStates.jp.refreshing).toBe(true)

    done(posted[0])
    await settle()
    expect(big.over).toBe(true)
    const state = useSekaiDataStore().regionStates.jp
    expect(state.refreshing).toBe(false)
    expect([...state.files].sort()).toEqual(["cards", "events"])
  })

  test("a file on its way is waited for, not asked for again", async () => {
    ensure(["cards", "skills"])
    const second = ensure(["cards", "events"])
    await settle()
    expect(posted.map((request) => request.files)).toEqual([["cards", "skills"], ["events"]])

    done(posted[1])
    await settle()
    expect(second.over).toBe(false)
    done(posted[0])
    await settle()
    expect(second.over).toBe(true)
  })

  test("a forced request does not settle for one that may answer from the cache", async () => {
    ensure(["cards"])
    ensure(["cards"], { force: true })
    ensure(["cards"], { force: true })
    await settle()
    expect(posted.map((request) => [request.force, request.files])).toEqual([
      [false, ["cards"]],
      [true, ["cards"]],
    ])
  })

  test("one that fails leaves the others running", async () => {
    const failing = ensure(["cards"])
    const other = ensure(["events"])
    await settle()
    answer({ type: "error", requestId: posted[0]?.requestId, region: "jp", message: "no connection" })
    await settle()
    expect(String(failing.error)).toContain("no connection")
    expect(other.over).toBe(false)
    expect(useSekaiDataStore().regionStates.jp.refreshing).toBe(true)

    done(posted[1])
    await settle()
    expect(useSekaiDataStore().regionStates.jp).toMatchObject({ status: "ready", refreshing: false, error: null })
  })

  test("progress is that of all of them, and does not start over when one ends", async () => {
    ensure(["cards"])
    ensure(["events"])
    await settle()
    const progress = () => useSekaiDataStore().regionStates.jp.progress
    answer({ type: "progress", requestId: posted[0]?.requestId, region: "jp", phase: "fetching-master", progress: 20 })
    answer({ type: "progress", requestId: posted[1]?.requestId, region: "jp", phase: "fetching-master", progress: 60 })
    expect(progress()).toBe(40)
    done(posted[1])
    expect(progress()).toBe(60)
    done(posted[0])
    expect(progress()).toBe(100)
  })
})
