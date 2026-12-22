import { describe, expect, test } from "bun:test"
import { isFatalDeckRecommendEngineError, normalizeDeckRecommendWorkerError } from "./worker-error"

describe("normalizeDeckRecommendWorkerError", () => {
  test("uses the message from an Error", () => {
    expect(normalizeDeckRecommendWorkerError(new Error("failed"))).toBe("failed")
  })

  test("includes the constructor name for error-like objects", () => {
    class WorkerFailure {
      message = "bad payload"
    }
    expect(normalizeDeckRecommendWorkerError(new WorkerFailure())).toBe("WorkerFailure: bad payload")
  })

  test("normalizes an Emscripten exception without a message", () => {
    class Exception {}
    expect(normalizeDeckRecommendWorkerError(new Exception())).toBe("wasm engine failed to execute recommendation")
  })

  test("falls back to the constructor name or primitive value", () => {
    class WorkerFailure {}
    expect(normalizeDeckRecommendWorkerError(new WorkerFailure())).toBe("WorkerFailure")
    expect(normalizeDeckRecommendWorkerError("stopped")).toBe("stopped")
  })
})

describe("isFatalDeckRecommendEngineError", () => {
  test("gives up on an engine that trapped or ran out of memory", () => {
    expect(isFatalDeckRecommendEngineError(new WebAssembly.RuntimeError("unreachable"))).toBe(true)
    expect(isFatalDeckRecommendEngineError(new RangeError("Array buffer allocation failed"))).toBe(true)
    expect(isFatalDeckRecommendEngineError(new Error("std::bad_alloc"))).toBe(true)
  })

  test("keeps an engine that only refused the request", () => {
    class Exception {}
    expect(isFatalDeckRecommendEngineError(new Error("Cannot recommend any deck in 3 cards"))).toBe(false)
    expect(isFatalDeckRecommendEngineError(new Error("master data is missing: cards"))).toBe(false)
    expect(isFatalDeckRecommendEngineError(new Exception())).toBe(false)
  })
})
