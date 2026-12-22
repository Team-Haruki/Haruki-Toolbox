/**
 * `fetch` that gives up after `timeoutMs`. `read` runs inside the limit, so a
 * body that stops arriving counts too; it can start the limit over with its
 * second argument (see `readWhileArriving`). The caller's own `signal` still
 * cancels the request; without either, `fetch(url, { signal:
 * AbortSignal.timeout(ms) })` does the same.
 *
 * Rejects with the caller's abort reason, or with a `TimeoutError` that
 * `classifyTransportError` reports as a timeout.
 */
export async function fetchWithTimeout<T>(
  url: string,
  { timeoutMs, signal, ...init }: RequestInit & { timeoutMs: number },
  read: (response: Response, restartLimit: () => void) => Promise<T>,
): Promise<T> {
  const controller = new AbortController()
  const cancel = () => controller.abort(signal?.reason)
  if (signal?.aborted) {
    cancel()
  } else {
    signal?.addEventListener("abort", cancel, { once: true })
  }
  let timer: ReturnType<typeof setTimeout> | undefined
  const restartLimit = () => {
    clearTimeout(timer)
    timer = setTimeout(
      () => controller.abort(new DOMException(`${url}: timed out`, "TimeoutError")),
      timeoutMs,
    )
  }
  restartLimit()
  try {
    return await read(await fetch(url, { ...init, signal: controller.signal }), restartLimit)
  } finally {
    clearTimeout(timer)
    signal?.removeEventListener("abort", cancel)
  }
}

/**
 * Reads a large body for `fetchWithTimeout`: every piece starts the limit over,
 * so a slow line takes the time it needs and only one that stopped is given up.
 */
export async function readWhileArriving(response: Response, restartLimit: () => void): Promise<ArrayBuffer> {
  const pieces: Uint8Array<ArrayBuffer>[] = []
  const reader = response.body?.getReader()
  for (let next = await reader?.read(); next && !next.done; next = await reader?.read()) {
    restartLimit()
    pieces.push(next.value)
  }
  return new Blob(pieces).arrayBuffer()
}

export function isTimeoutError(error: unknown): boolean {
  return error instanceof DOMException && error.name === "TimeoutError"
}
