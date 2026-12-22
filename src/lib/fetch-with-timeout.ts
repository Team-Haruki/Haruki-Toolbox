/**
 * `fetch` that gives up after `timeoutMs`. `read` runs inside the limit, so a
 * body that stops arriving counts too. The caller's own `signal` still cancels
 * the request; without one, `fetch(url, { signal: AbortSignal.timeout(ms) })`
 * does the same.
 *
 * Rejects with the caller's abort reason, or with a `TimeoutError` that
 * `classifyTransportError` reports as a timeout.
 */
export async function fetchWithTimeout<T>(
  url: string,
  { timeoutMs, signal, ...init }: RequestInit & { timeoutMs: number },
  read: (response: Response) => Promise<T>,
): Promise<T> {
  const controller = new AbortController()
  const cancel = () => controller.abort(signal?.reason)
  if (signal?.aborted) {
    cancel()
  } else {
    signal?.addEventListener("abort", cancel, { once: true })
  }
  const timer = setTimeout(
    () => controller.abort(new DOMException(`${url}: timed out`, "TimeoutError")),
    timeoutMs,
  )
  try {
    return await read(await fetch(url, { ...init, signal: controller.signal }))
  } finally {
    clearTimeout(timer)
    signal?.removeEventListener("abort", cancel)
  }
}

export function isTimeoutError(error: unknown): boolean {
  return error instanceof DOMException && error.name === "TimeoutError"
}
