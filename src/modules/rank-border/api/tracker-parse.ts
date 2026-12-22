import { asRecord } from "@/lib/record-utils"
import { normalizeSekaiRegion } from "@/lib/sekai-region"
import type { SekaiRegion } from "@/types"

export type RankBorderTrackerError = Error & {
  status?: number
}

export type RankBorderRealtimeOnline = {
  total: number
  topic: number
}

/** What a realtime subscriber hears about the event it follows. */
export type RankBorderRealtimeEvent =
  | {
      type: "updated"
      server: SekaiRegion
      eventId: number
      timestamp: number | null
      /** Tracker cache epoch for this push; null from servers that predate it. */
      version: number | null
    }
  | {
      type: "online"
      server: SekaiRegion
      eventId: number
      online: RankBorderRealtimeOnline
    }
  /** The connection is gone, and the subscription with it. */
  | { type: "closed" }

/** A push of the tracker socket; null for messages this app does not know. */
export function parseRealtimeEvent(message: Record<string, unknown>): Exclude<RankBorderRealtimeEvent, { type: "closed" }> | null {
  const server = normalizeSekaiRegion(message.server)
  const eventId = normalizeOptionalPositiveInteger(message.eventId)
  if (!server || eventId == null) {
    return null
  }
  if (message.type === "updated") {
    return {
      type: "updated",
      server,
      eventId,
      timestamp: normalizeOptionalPositiveInteger(message.timestamp),
      version: normalizeTrackerVersion(message.version),
    }
  }
  const online = message.type === "online" ? normalizeRealtimeOnline(message.online) : null
  return online ? { type: "online", server, eventId, online } : null
}

export function normalizeRealtimeOnline(value: unknown): RankBorderRealtimeOnline | null {
  const record = asRecord(value)
  if (!record) {
    return null
  }

  const total = Number(record.total)
  const topic = Number(record.topic)
  return Number.isFinite(total) && Number.isFinite(topic)
    ? {
        total: Math.max(0, Math.floor(total)),
        topic: Math.max(0, Math.floor(topic)),
      }
    : null
}

/** The tracker's per-event cache epoch: a non-negative integer (number or digit string). */
export function normalizeTrackerVersion(value: unknown): number | null {
  const parsed = typeof value === "string" && /^\d+$/.test(value.trim()) ? Number(value.trim()) : value
  return typeof parsed === "number" && Number.isSafeInteger(parsed) && parsed >= 0 ? parsed : null
}

export function normalizePositiveInteger(value: unknown): number {
  const parsed = normalizeOptionalPositiveInteger(value)
  if (parsed == null) {
    throw new Error("Positive integer is required")
  }
  return parsed
}

export function normalizeOptionalPositiveInteger(value: unknown): number | null {
  const parsed = Number(value)
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null
}

export function createTrackerError(message: string, status: number | undefined): RankBorderTrackerError {
  const error = new Error(message) as RankBorderTrackerError
  error.status = status
  return error
}

/** The tracker's answer to a request that failed, as an error carrying its status. */
export async function readTrackerError(response: Response, label: string): Promise<RankBorderTrackerError> {
  const message = await readErrorMessage(response)
  return createTrackerError(message || `${label} failed: HTTP ${response.status}`, response.status)
}

export function isRankBorderTrackerNotFoundError(error: unknown): boolean {
  return asRecord(error)?.status === 404
}

export function toError(error: unknown, fallbackMessage: string): Error {
  return error instanceof Error ? error : new Error(fallbackMessage)
}

async function readErrorMessage(response: Response): Promise<string> {
  try {
    const value: unknown = await response.clone().json()
    const message = extractTrackerErrorMessage(value)
    if (message) {
      return message
    }
  } catch {
    // Not JSON: the text itself is the message.
  }

  try {
    return await response.text()
  } catch {
    return ""
  }
}

function extractTrackerErrorMessage(value: unknown): string | null {
  if (typeof value === "string") {
    return value.trim() || null
  }

  const record = asRecord(value)
  if (!record) {
    return null
  }

  return readStringField(record, "message")
    ?? readStringField(record, "error_description")
    ?? readStringField(record, "errorDescription")
    ?? readStringField(record, "detail")
    ?? extractTrackerErrorMessage(record.error)
    ?? readStringField(record, "status")
}

function readStringField(record: Record<string, unknown>, key: string): string | null {
  const value = record[key]
  return typeof value === "string" && value.trim() ? value.trim() : null
}
