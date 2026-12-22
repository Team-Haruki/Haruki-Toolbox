import { afterEach, beforeEach, describe, expect, jest, test } from "bun:test"
import { classifyTransportError } from "./error-utils"
import { fetchWithTimeout, isTimeoutError } from "./fetch-with-timeout"

const realFetch = globalThis.fetch

/** Rejects with the abort reason as a browser does, whether it hangs on the headers or on the body. */
function hangUntilAborted(signal: AbortSignal | null | undefined): Promise<never> {
  return new Promise((_, reject) => {
    if (signal?.aborted) {
      reject(signal.reason)
      return
    }
    signal?.addEventListener("abort", () => reject(signal.reason), { once: true })
  })
}

beforeEach(() => {
  jest.useFakeTimers()
})

afterEach(() => {
  jest.useRealTimers()
  globalThis.fetch = realFetch
})

describe("fetchWithTimeout", () => {
  test("gives up on a host that never answers, with an error reported as a timeout", async () => {
    globalThis.fetch = ((_url: string, init?: RequestInit) => hangUntilAborted(init?.signal)) as unknown as typeof fetch
    const failure = fetchWithTimeout("https://example.test/a", { timeoutMs: 1_000 }, (response) => response.json())
      .catch((error: unknown) => error)

    jest.advanceTimersByTime(1_000)

    const error = await failure
    expect(isTimeoutError(error)).toBe(true)
    expect(classifyTransportError(error)).toEqual({ kind: "timeout" })
  })

  test("the limit covers the body as well", async () => {
    let signal: AbortSignal | null | undefined
    globalThis.fetch = (async (_url: string, init?: RequestInit) => {
      signal = init?.signal
      return new Response("{")
    }) as unknown as typeof fetch
    const failure = fetchWithTimeout("https://example.test/b", { timeoutMs: 1_000 }, () => hangUntilAborted(signal))
      .catch((error: unknown) => error)

    for (let turn = 0; turn < 5; turn += 1) {
      await Promise.resolve()
    }
    jest.advanceTimersByTime(1_000)

    expect(isTimeoutError(await failure)).toBe(true)
  })

  test("the caller's abort wins and keeps its own reason", async () => {
    globalThis.fetch = ((_url: string, init?: RequestInit) => hangUntilAborted(init?.signal)) as unknown as typeof fetch
    const caller = new AbortController()
    const failure = fetchWithTimeout("https://example.test/c", { timeoutMs: 1_000, signal: caller.signal }, (response) => response.json())
      .catch((error: unknown) => error)

    const reason = new Error("left the page")
    caller.abort(reason)

    expect(await failure).toBe(reason)
  })

  test("an answer in time is returned and stops the clock", async () => {
    let signal: AbortSignal | null | undefined
    globalThis.fetch = (async (_url: string, init?: RequestInit) => {
      signal = init?.signal
      return Response.json({ ok: true })
    }) as unknown as typeof fetch

    expect(await fetchWithTimeout("https://example.test/d", { timeoutMs: 1_000 }, (response) => response.json())).toEqual({ ok: true })
    jest.advanceTimersByTime(5_000)
    expect(signal?.aborted).toBe(false)
  })
})
