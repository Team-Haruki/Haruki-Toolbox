import type { SekaiRegion } from "@/types"
import { createRequestId } from "@/lib/request-id"
import type { SekaiDataWorkerEvent, SekaiDataWorkerRequest } from "./worker-protocol"

type SekaiDataWorkerListener = (event: SekaiDataWorkerEvent) => void

const listeners = new Set<SekaiDataWorkerListener>()
const pendingRequests = new Map<string, SekaiRegion>()
let worker: Worker | null = null
let idleWaiters: (() => void)[] = []

/**
 * Resolves once nothing has been fetched for `settleMs`: a page asks for its
 * next table right after the one before it.
 */
export async function whenSekaiDataIdle(settleMs = 500): Promise<void> {
  do {
    if (pendingRequests.size > 0) {
      await new Promise<void>((resolve) => idleWaiters.push(resolve))
    }
    await new Promise((resolve) => setTimeout(resolve, settleMs))
  } while (pendingRequests.size > 0)
}

function wakeIdleWaiters() {
  if (pendingRequests.size === 0) {
    idleWaiters.forEach((resolve) => resolve())
    idleWaiters = []
  }
}

export function subscribeSekaiDataWorker(listener: SekaiDataWorkerListener): () => void {
  listeners.add(listener)
  ensureWorker()
  return () => {
    listeners.delete(listener)
  }
}

// Omit<Union, K> keeps only the keys common to every member, so omit per member.
type SekaiDataWorkerRequestInput<Request = SekaiDataWorkerRequest> = Request extends SekaiDataWorkerRequest
  ? Omit<Request, "requestId"> & { requestId?: string }
  : never

export function postSekaiDataWorkerRequest(request: SekaiDataWorkerRequestInput): string {
  const requestId = request.requestId ?? createRequestId()
  const workerRequest = { ...request, requestId } as SekaiDataWorkerRequest
  if (workerRequest.type !== "prepare-region") {
    pendingRequests.set(requestId, workerRequest.region)
  }
  try {
    ensureWorker().postMessage(workerRequest)
  } catch (error) {
    pendingRequests.delete(requestId)
    throw error
  }
  return requestId
}

function ensureWorker(): Worker {
  if (typeof Worker === "undefined") {
    throw new Error("Web Worker is unavailable")
  }

  if (worker) {
    return worker
  }

  worker = new Worker(new URL("./update-worker.ts", import.meta.url), { type: "module" })
  worker.addEventListener("message", (event: MessageEvent<SekaiDataWorkerEvent>) => {
    if (event.data.type === "done" || event.data.type === "cleared" || event.data.type === "error") {
      pendingRequests.delete(event.data.requestId)
    }
    for (const listener of listeners) {
      listener(event.data)
    }
    wakeIdleWaiters()
  })
  worker.addEventListener("error", (event) => {
    const failedRequests = [...pendingRequests]
    pendingRequests.clear()
    worker?.terminate()
    worker = null

    for (const [requestId, region] of failedRequests) {
      const errorEvent: SekaiDataWorkerEvent = {
        type: "error",
        requestId,
        region,
        message: event.message || "Master data worker failed",
      }
      for (const listener of listeners) {
        listener(errorEvent)
      }
    }
    wakeIdleWaiters()
  })
  return worker
}
