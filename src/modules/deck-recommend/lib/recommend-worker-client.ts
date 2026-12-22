import type { RecommendMusic, RecommendResult } from "haruki-sekai-deck-recommend-cpp"
import { createRequestId } from "@/lib/request-id"
import {
  createDeckRecommendDataKey,
  type DeckRecommendWorkerDataSource,
  type DeckRecommendWorkerEvent,
  type DeckRecommendWorkerMusicRequest,
  type DeckRecommendWorkerProgressPhase,
  type DeckRecommendWorkerRecommendBatchRequest,
  type DeckRecommendWorkerRecommendRequest,
  type DeckRecommendWorkerRequest,
  type DeckRecommendWorkerRequestWithoutId,
} from "./worker-protocol"
import { normalizeDeckRecommendWorkerError } from "./worker-error"

/**
 * The app-wide pool of recommendation engine workers.
 *
 * One worker holds one engine with one copy of the master data (~200 MB
 * resident), so the pool is sized by `worker-pool-policy` per device and
 * shared by every page that recommends (deck page, planner, song ranking).
 * Entry 0 doubles as the "shared" engine for single requests such as music
 * scoring. Workers survive page changes until an idle timer disposes them, so
 * coming back to the page does not pay the data load again.
 */
type PoolEntry = {
  worker: Worker
  ready: Promise<void>
  loadedDataKey: string | null
  dataLoads: Map<string, Promise<void>>
  /** One "fail it" callback per request in flight. */
  pending: Set<(error: Error) => void>
  /** Why it left the pool; every later request fails with this. */
  failure: Error | null
}

/** An engine as a run holds it: the pool can drop it or change around it in the meantime. */
export type DeckRecommendEngine = PoolEntry

/** The page that asked was left and its engines released (phones do that at once): nothing to report. */
export class DeckRecommendEngineReleasedError extends Error {
  constructor() {
    super("Deck recommend engines were released")
    this.name = "DeckRecommendEngineReleasedError"
  }
}

const pool: PoolEntry[] = []
let idleDisposeTimer: ReturnType<typeof setTimeout> | null = null

// Loading master data into the engine parses tens of MB inside the worker
// and can far exceed 30s on a cold start or slower machines.
const LOAD_DATA_TIMEOUT_MS = 180000
const PRELOAD_TIMEOUT_MS = 60000
const DISPOSE_TIMEOUT_MS = 1000
// The engine ends a search at its own `timeout_ms`, so this only catches a
// worker that died without a word. On top of the search it allows for a data
// load and for the requests queued before this one.
const RECOMMEND_ALLOWANCE_MS = LOAD_DATA_TIMEOUT_MS * 2

export function createDeckRecommendWorker(): Worker {
  if (typeof Worker === "undefined") {
    throw new Error("Web Worker is unavailable")
  }

  return new Worker(new URL("./recommend-worker.ts", import.meta.url), { type: "module" })
}

export function getDeckRecommendWorkerPoolSize(): number {
  return pool.length
}

/**
 * Sizes the pool to exactly `size` engines (the page's execution mode and
 * algorithm selection decide the number) and waits until every kept engine
 * has instantiated its WASM module. Shrinking never removes a worker that
 * still has a request in flight.
 */
export async function ensureDeckRecommendWorkerPool(size: number): Promise<void> {
  cancelDeckRecommendWorkerPoolDisposal()
  const targetCount = Math.max(1, Math.floor(size))
  growPool(targetCount)

  const removable = pool.slice(targetCount).filter((entry) => entry.pending.size === 0)
  for (const entry of removable) {
    pool.splice(pool.indexOf(entry), 1)
  }
  await Promise.allSettled(removable.map(disposePoolEntry))
  await Promise.all(pool.slice(0, targetCount).map((entry) => entry.ready))
}

/**
 * Makes sure at least `size` engines exist without releasing any extra ones
 * another page may be using (a song ranking needs one engine, the deck page
 * next to it may hold four). Resolves with the first `size` of them.
 */
export async function growDeckRecommendWorkerPool(size: number): Promise<DeckRecommendEngine[]> {
  cancelDeckRecommendWorkerPoolDisposal()
  const targetCount = Math.max(1, Math.floor(size))
  growPool(targetCount)
  const engines = pool.slice(0, targetCount)
  await Promise.all(engines.map((entry) => entry.ready))
  return engines
}

function growPool(targetCount: number) {
  while (pool.length < targetCount) {
    pool.push(createPoolEntry())
  }
}

/**
 * Makes the first `size` engines hold `source` and resolves with them. Each
 * worker reads the tables from IndexedDB itself; the page only ships the
 * descriptor.
 */
export async function preloadDeckRecommendWorkerData(
  source: DeckRecommendWorkerDataSource,
  size: number,
  options: {
    isCurrent?: () => boolean
    onProgress?: (phase: DeckRecommendWorkerProgressPhase) => void
  } = {},
): Promise<DeckRecommendEngine[]> {
  const engines = await growDeckRecommendWorkerPool(size)
  const isCurrent = options.isCurrent ?? (() => true)
  if (isCurrent()) {
    await Promise.all(engines.map((entry) => loadDataIntoEntry(entry, source, isCurrent, options.onProgress)))
  }
  return engines
}

export function recommendOnDeckRecommendWorker(
  engine: DeckRecommendEngine,
  input: Omit<DeckRecommendWorkerRecommendRequest, "type" | "requestId">,
  onEvent?: (event: DeckRecommendWorkerEvent) => void,
): Promise<{ result: RecommendResult; elapsedMs: number }> {
  return runWorkerRequest(engine, { type: "recommend", ...input }, {
    successType: "done",
    timeoutMs: RECOMMEND_ALLOWANCE_MS + (input.options.timeout_ms ?? 0),
    onEvent,
  }).then((event) => ({ result: event.result, elapsedMs: event.elapsedMs }))
}

export function recommendBatchOnDeckRecommendWorker(
  engine: DeckRecommendEngine,
  input: Omit<DeckRecommendWorkerRecommendBatchRequest, "type" | "requestId">,
  onEvent?: (event: DeckRecommendWorkerEvent) => void,
): Promise<{ results: RecommendResult[]; elapsedMs: number }> {
  return runWorkerRequest(engine, { type: "recommend-batch", ...input }, {
    successType: "batch-done",
    timeoutMs: RECOMMEND_ALLOWANCE_MS + input.optionsList.reduce((sum, options) => sum + (options.timeout_ms ?? 0), 0),
    onEvent,
  }).then((event) => ({ results: event.results, elapsedMs: event.elapsedMs }))
}

export async function recommendMusicOnDeckRecommendWorker(
  input: Omit<DeckRecommendWorkerMusicRequest, "type" | "requestId">,
): Promise<RecommendMusic[]> {
  const [engine] = await growDeckRecommendWorkerPool(1)
  const event = await runWorkerRequest(engine, { type: "recommend-music", ...input }, {
    successType: "music-done",
    timeoutMs: RECOMMEND_ALLOWANCE_MS,
  })
  return event.results
}

export async function disposeDeckRecommendWorkerPool(): Promise<void> {
  cancelDeckRecommendWorkerPoolDisposal()
  const entries = pool.splice(0)
  await Promise.allSettled(entries.map(disposePoolEntry))
}

/**
 * Disposes the pool after `delayMs` of nobody needing it; `0` disposes right
 * away. A request still in flight postpones the disposal.
 */
export function scheduleDeckRecommendWorkerPoolDisposal(delayMs: number): void {
  cancelDeckRecommendWorkerPoolDisposal()
  if (pool.length === 0) {
    return
  }
  if (delayMs <= 0) {
    void disposeDeckRecommendWorkerPool()
    return
  }
  idleDisposeTimer = setTimeout(() => {
    idleDisposeTimer = null
    if (pool.some((entry) => entry.pending.size > 0)) {
      scheduleDeckRecommendWorkerPoolDisposal(delayMs)
      return
    }
    void disposeDeckRecommendWorkerPool()
  }, delayMs)
}

export function cancelDeckRecommendWorkerPoolDisposal(): void {
  if (idleDisposeTimer != null) {
    clearTimeout(idleDisposeTimer)
    idleDisposeTimer = null
  }
}

function createPoolEntry(): PoolEntry {
  const worker = createDeckRecommendWorker()
  const entry: PoolEntry = {
    worker,
    ready: Promise.resolve(),
    loadedDataKey: null,
    dataLoads: new Map(),
    pending: new Set(),
    failure: null,
  }
  // An engine can break between requests too, so it is watched as long as it lives.
  worker.addEventListener("error", (event) => {
    retirePoolEntry(entry, new Error(`Deck recommend worker failed: ${event.message || "no details"}`))
  })
  // Fires when an event from the worker cannot be deserialized (for example
  // under memory pressure); without this the request would hang silently.
  worker.addEventListener("messageerror", () => {
    retirePoolEntry(entry, new Error("Deck recommend worker failed: its message could not be deserialized"))
  })
  // Worker-level failures (deserialization, uncaught errors) are not tied to a
  // request but doom every request waiting on this worker.
  worker.addEventListener("message", ({ data: event }: MessageEvent<DeckRecommendWorkerEvent>) => {
    if (event.requestId === "worker" && event.type === "error") {
      retirePoolEntry(entry, new Error(event.message))
    }
  })
  entry.ready = runWorkerRequest(entry, { type: "preload" }, {
    successType: "ready",
    timeoutMs: PRELOAD_TIMEOUT_MS,
  }).then(() => undefined)
  // A failed warm-up (WASM fetch blocked, out of memory) is reported by
  // whichever request awaits it.
  entry.ready.catch((error: Error) => retirePoolEntry(entry, error))
  return entry
}

/**
 * Takes a broken worker out of the pool, so that the next attempt starts a
 * fresh engine instead of failing on this one again. A terminated worker
 * fires no more events, so everything still waiting for it fails here, and
 * so does what a run that holds it asks later.
 */
function retirePoolEntry(entry: PoolEntry, error: Error) {
  const index = pool.indexOf(entry)
  if (index !== -1) {
    pool.splice(index, 1)
  }
  entry.failure ??= error
  entry.worker.terminate()
  for (const fail of [...entry.pending]) {
    fail(error)
  }
}

async function disposePoolEntry(entry: PoolEntry): Promise<void> {
  try {
    await runWorkerRequest(entry, { type: "dispose" }, {
      successType: "disposed",
      timeoutMs: DISPOSE_TIMEOUT_MS,
      resolveOnTimeout: true,
    })
  } catch {
    // The worker is terminated either way.
  } finally {
    retirePoolEntry(entry, new DeckRecommendEngineReleasedError())
  }
}

async function loadDataIntoEntry(
  entry: PoolEntry,
  source: DeckRecommendWorkerDataSource,
  isCurrent: () => boolean,
  onProgress?: (phase: DeckRecommendWorkerProgressPhase) => void,
): Promise<void> {
  const dataKey = createDeckRecommendDataKey(source)
  if (entry.loadedDataKey === dataKey) {
    return
  }

  let pending = entry.dataLoads.get(dataKey)
  if (!pending) {
    pending = (async () => {
      await entry.ready
      if (!isCurrent()) {
        return
      }
      await runWorkerRequest(entry, { type: "load-data", data: source }, {
        successType: "data-loaded",
        timeoutMs: LOAD_DATA_TIMEOUT_MS,
        onEvent: (event) => {
          if (event.type === "progress") {
            onProgress?.(event.phase)
          }
        },
      })
      entry.loadedDataKey = dataKey
    })().finally(() => {
      entry.dataLoads.delete(dataKey)
    })
    entry.dataLoads.set(dataKey, pending)
  }
  await pending
}

type SuccessEvent<TType extends DeckRecommendWorkerEvent["type"]> = Extract<DeckRecommendWorkerEvent, { type: TType }>

function runWorkerRequest<TType extends Exclude<DeckRecommendWorkerEvent["type"], "progress" | "error">>(
  entry: PoolEntry,
  request: DeckRecommendWorkerRequestWithoutId,
  options: {
    successType: TType
    timeoutMs?: number
    resolveOnTimeout?: boolean
    onEvent?: (event: DeckRecommendWorkerEvent) => void
  },
): Promise<SuccessEvent<TType>> {
  if (entry.failure) {
    return Promise.reject(entry.failure)
  }
  return new Promise<SuccessEvent<TType>>((resolve, reject) => {
    const requestId = createRequestId()
    const worker = entry.worker
    let stopTimeout: (() => void) | null = null
    let finished = false

    const cleanup = () => {
      worker.removeEventListener("message", handleMessage)
      stopTimeout?.()
    }
    const finish = (error?: Error, event?: SuccessEvent<TType>) => {
      if (finished) {
        return
      }
      finished = true
      entry.pending.delete(finish)
      cleanup()
      if (error) {
        reject(error)
        return
      }
      resolve(event as SuccessEvent<TType>)
    }
    const handleMessage = (messageEvent: MessageEvent<DeckRecommendWorkerEvent>) => {
      const event = messageEvent.data
      if (event.requestId !== requestId) {
        return
      }

      options.onEvent?.(event)
      if (event.type === options.successType) {
        finish(undefined, event as SuccessEvent<TType>)
        return
      }
      if (event.type === "error" && event.fatal) {
        retirePoolEntry(entry, new Error(`Deck recommend worker failed: ${event.message}`))
        return
      }
      if (event.type === "error") {
        finish(new Error(event.message))
      }
    }

    entry.pending.add(finish)
    worker.addEventListener("message", handleMessage)
    if (options.timeoutMs != null) {
      stopTimeout = startTimeout(options.timeoutMs, () => {
        if (options.resolveOnTimeout) {
          finish(undefined, { type: options.successType, requestId } as unknown as SuccessEvent<TType>)
          return
        }
        retirePoolEntry(entry, new Error(`Deck recommend worker ${request.type} timed out`))
      })
    }
    try {
      worker.postMessage({ ...request, requestId } satisfies DeckRecommendWorkerRequest)
    } catch (error) {
      finish(error instanceof Error ? error : new Error(normalizeDeckRecommendWorkerError(error)))
    }
  })
}

const TIMEOUT_TICK_MS = 1000

/**
 * Counted in ticks: a phone that suspends the tab stops the worker as well,
 * and that time must not end a search that goes on when the player returns.
 */
function startTimeout(timeoutMs: number, onTimeout: () => void): () => void {
  let remainingMs = timeoutMs
  const timer = setInterval(() => {
    remainingMs -= TIMEOUT_TICK_MS
    if (remainingMs <= 0) {
      clearInterval(timer)
      onTimeout()
    }
  }, TIMEOUT_TICK_MS)
  return () => clearInterval(timer)
}
