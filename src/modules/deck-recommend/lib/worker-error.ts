function readErrorName(error: object): string | undefined {
  const name = error.constructor?.name
  return name && name !== "Object" ? name : undefined
}

function readErrorMessage(error: object): string | undefined {
  if (!("message" in error) || typeof error.message !== "string") {
    return undefined
  }
  return error.message || undefined
}

export function normalizeDeckRecommendWorkerError(error: unknown): string {
  if (error instanceof Error && error.message) {
    return error.message
  }
  if (typeof error !== "object" || error === null) {
    return String(error)
  }

  const name = readErrorName(error)
  const message = readErrorMessage(error)
  if (message) {
    return name ? `${name}: ${message}` : message
  }
  if (error.constructor?.name === "Exception") {
    return "wasm engine failed to execute recommendation"
  }
  return name ?? String(error)
}

/**
 * Whether an error leaves the engine unusable: a trap or an abort stops the
 * WASM module half way, and memory it ran out of never comes back. Everything
 * else (too few cards, a missing table) is an answer, and the engine goes on.
 */
export function isFatalDeckRecommendEngineError(error: unknown): boolean {
  return error instanceof WebAssembly.RuntimeError
    || error instanceof RangeError
    || /bad_alloc|out of memory/i.test(normalizeDeckRecommendWorkerError(error))
}
