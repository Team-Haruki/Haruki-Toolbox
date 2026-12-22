import "@/core/session/session-test-storage"
import { afterEach, beforeEach, expect, spyOn, test } from "bun:test"
import {
  disableKratosOtherSessions,
  disableKratosSession,
  fetchKratosBrowserFlow,
  fetchKratosFlowError,
  fetchKratosMySessions,
} from "./kratos"

const realFetch = globalThis.fetch
let limit: AbortController
let timeout: ReturnType<typeof spyOn<typeof AbortSignal, "timeout">>

/** A Kratos that takes the request and never answers. */
beforeEach(() => {
  limit = new AbortController()
  timeout = spyOn(AbortSignal, "timeout").mockImplementation(() => limit.signal)
  globalThis.fetch = ((_url: string, init?: RequestInit) => new Promise((_, reject) => {
    init?.signal?.addEventListener("abort", () => reject(init.signal?.reason))
  })) as unknown as typeof fetch
})

afterEach(() => {
  timeout.mockRestore()
  globalThis.fetch = realFetch
})

test.each([
  ["a flow", () => fetchKratosBrowserFlow("login", "flow-1")],
  ["the error of a flow", () => fetchKratosFlowError("error-1")],
  ["the session list", () => fetchKratosMySessions()],
  ["a sign-out elsewhere", () => disableKratosSession("session-1")],
  ["a sign-out everywhere else", () => disableKratosOtherSessions()],
] as Array<[string, () => Promise<unknown>]>)("%s does not wait for ever", async (_name, request) => {
  const failure = request().catch((error: unknown) => error)
  limit.abort(new DOMException("timed out", "TimeoutError"))
  expect(await failure).toHaveProperty("name", "TimeoutError")
})
