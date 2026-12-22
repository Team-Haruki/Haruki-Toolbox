import { afterAll, describe, expect, test } from "bun:test"
import { postSekaiDataWorkerRequest, whenSekaiDataIdle } from "./update-client"

type Listener = (event: { data?: unknown; message?: string }) => void
const listeners = new Map<string, Listener>()

class FakeWorker {
  addEventListener(type: string, listener: Listener) {
    listeners.set(type, listener)
  }
  postMessage() {}
  terminate() {}
}

const originalWorker = globalThis.Worker
Object.assign(globalThis, { Worker: FakeWorker })
afterAll(() => {
  // The client keeps its worker until it breaks: the next file gets its own.
  listeners.get("error")?.({ message: "over" })
  Object.assign(globalThis, { Worker: originalWorker })
})

const SETTLE_MS = 10
const request = () => postSekaiDataWorkerRequest({ type: "ensure-region", region: "jp" })
const finish = (requestId: string) => listeners.get("message")?.({ data: { type: "cleared", requestId, region: "jp" } })

function idle() {
  const state = { reached: false }
  void whenSekaiDataIdle(SETTLE_MS).then(() => {
    state.reached = true
  })
  return state
}

describe("waiting for the master data", () => {
  test("lasts until every request is answered, the ones that follow included", async () => {
    const first = request()
    const second = request()
    const state = idle()
    finish(first)
    await Bun.sleep(3 * SETTLE_MS)
    expect(state.reached).toBe(false)

    finish(second)
    const third = request()
    await Bun.sleep(3 * SETTLE_MS)
    expect(state.reached).toBe(false)

    finish(third)
    await Bun.sleep(3 * SETTLE_MS)
    expect(state.reached).toBe(true)
  })

  test("is short when nothing is asked for, or only a version ahead", async () => {
    postSekaiDataWorkerRequest({ type: "prepare-region", region: "jp" })
    const state = idle()
    await Bun.sleep(3 * SETTLE_MS)
    expect(state.reached).toBe(true)
  })

  test("ends when the worker breaks", async () => {
    request()
    const state = idle()
    listeners.get("error")?.({ message: "broken" })
    await Bun.sleep(3 * SETTLE_MS)
    expect(state.reached).toBe(true)
  })
})
