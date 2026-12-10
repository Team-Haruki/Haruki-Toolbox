/**
 * The play queue as plain data: which songs are lined up and which one is
 * current. Every operation returns a new queue, so the composable that owns
 * the state can swap it in one assignment and the rules have tests.
 *
 * A song appears at most once in a queue (per server), which gives each row
 * a stable key and makes "play next" a move rather than a duplicate.
 */
import type { SekaiRegion } from "@/types"

export type QueueItem = {
  /** The server the song is played from: its audio, filler and versions all come from this one. */
  region: SekaiRegion
  musicId: number
  /** A pinned vocal version; null plays the listener's preferred kind. */
  vocalId: number | null
}

export type PlayQueue = {
  items: readonly QueueItem[]
  /** The current item; -1 only when the queue is empty. */
  index: number
}

export const REPEAT_MODES = ["off", "all", "one"] as const
export type RepeatMode = (typeof REPEAT_MODES)[number]

/** Far above any server's song count; a guard against a runaway caller. */
export const PLAY_QUEUE_LIMIT = 2000

export const EMPTY_PLAY_QUEUE: PlayQueue = { items: [], index: -1 }

const REGIONS: readonly string[] = ["jp", "en", "tw", "kr", "cn"]

export function queueItemKey(item: Pick<QueueItem, "region" | "musicId">): string {
  return `${item.region}:${item.musicId}`
}

function dedupe(items: readonly QueueItem[]): QueueItem[] {
  const seen = new Set<string>()
  const result: QueueItem[] = []
  for (const item of items) {
    const key = queueItemKey(item)
    if (!seen.has(key)) {
      seen.add(key)
      result.push(item)
    }
  }
  return result
}

export function findQueueIndex(queue: PlayQueue, item: Pick<QueueItem, "region" | "musicId">): number {
  const key = queueItemKey(item)
  return queue.items.findIndex((candidate) => queueItemKey(candidate) === key)
}

/** A queue of `items` (repeats dropped) that starts at the song `items[startIndex]`. */
export function createPlayQueue(items: readonly QueueItem[], startIndex = 0): PlayQueue {
  const start = items[startIndex] ?? items[0]
  if (!start) {
    return EMPTY_PLAY_QUEUE
  }
  let unique = dedupe(items)
  let index = unique.findIndex((item) => queueItemKey(item) === queueItemKey(start))
  if (unique.length > PLAY_QUEUE_LIMIT) {
    // Keep the window that holds the starting song.
    const from = index < PLAY_QUEUE_LIMIT ? 0 : index - PLAY_QUEUE_LIMIT + 1
    unique = unique.slice(from, from + PLAY_QUEUE_LIMIT)
    index -= from
  }
  return { items: unique, index }
}

/**
 * Puts `items` right after the current song, in order. A song already
 * waiting elsewhere moves there; the current song stays where it is.
 */
export function insertNextInQueue(queue: PlayQueue, items: readonly QueueItem[]): PlayQueue {
  const current = queue.items[queue.index]
  if (!current) {
    return createPlayQueue(items)
  }
  const currentKey = queueItemKey(current)
  const incoming = dedupe(items).filter((item) => queueItemKey(item) !== currentKey)
  if (incoming.length === 0) {
    return queue
  }
  const incomingKeys = new Set(incoming.map(queueItemKey))
  const rest = queue.items.filter((item) => !incomingKeys.has(queueItemKey(item)))
  const at = rest.findIndex((item) => queueItemKey(item) === currentKey)
  const merged = [...rest.slice(0, at + 1), ...incoming, ...rest.slice(at + 1)]
  if (merged.length <= PLAY_QUEUE_LIMIT) {
    return { items: merged, index: at }
  }
  // Over the limit the end of the queue goes first. When the current song sits too near the end for the
  // new songs to fit after it, the oldest history goes instead: what was asked for is never the part dropped.
  const kept = Math.min(incoming.length, PLAY_QUEUE_LIMIT - 1)
  const from = Math.max(0, at + 1 + kept - PLAY_QUEUE_LIMIT)
  return { items: merged.slice(from, from + PLAY_QUEUE_LIMIT), index: at - from }
}

/** Adds the songs that are not queued yet to the end. */
export function appendToQueue(queue: PlayQueue, items: readonly QueueItem[]): PlayQueue {
  if (queue.items.length === 0) {
    return createPlayQueue(items)
  }
  const present = new Set(queue.items.map(queueItemKey))
  const incoming = dedupe(items).filter((item) => !present.has(queueItemKey(item)))
  if (incoming.length === 0) {
    return queue
  }
  return { items: [...queue.items, ...incoming].slice(0, PLAY_QUEUE_LIMIT), index: queue.index }
}

/**
 * Makes `item` the current song without throwing the queue away: a queued
 * song is jumped to, a new one is slotted in after the current one.
 */
export function playNowInQueue(queue: PlayQueue, item: QueueItem): PlayQueue {
  const existing = findQueueIndex(queue, item)
  if (existing >= 0) {
    return { items: queue.items, index: existing }
  }
  const inserted = insertNextInQueue(queue, [item])
  return { items: inserted.items, index: findQueueIndex(inserted, item) }
}

/**
 * Drops the item at `index`. When that was the current song, the one that
 * followed it becomes current (or the new last one, if it was the last).
 */
export function removeFromQueue(queue: PlayQueue, index: number): PlayQueue {
  if (index < 0 || index >= queue.items.length) {
    return queue
  }
  const items = queue.items.filter((_, position) => position !== index)
  if (items.length === 0) {
    return EMPTY_PLAY_QUEUE
  }
  const current = index < queue.index ? queue.index - 1 : Math.min(queue.index, items.length - 1)
  return { items, index: current }
}

/** Moves one item; the current song stays the current song wherever it lands. */
export function moveInQueue(queue: PlayQueue, from: number, to: number): PlayQueue {
  const last = queue.items.length - 1
  if (from < 0 || from > last) {
    return queue
  }
  const target = Math.min(last, Math.max(0, to))
  if (target === from) {
    return queue
  }
  const currentKey = queue.items[queue.index] ? queueItemKey(queue.items[queue.index]) : null
  const items = [...queue.items]
  const [moved] = items.splice(from, 1)
  items.splice(target, 0, moved)
  return {
    items,
    index: currentKey == null ? queue.index : items.findIndex((item) => queueItemKey(item) === currentKey),
  }
}

/** Fisher–Yates on a copy; `random` returns a number in [0, 1). */
export function shuffleQueueItems<T>(items: readonly T[], random: () => number = Math.random): T[] {
  const result = [...items]
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.min(i, Math.floor(random() * (i + 1)))
    const swap = result[i]
    result[i] = result[j]
    result[j] = swap
  }
  return result
}

/** Reshuffles what comes after the current song; what was already played keeps its place. */
export function shuffleUpcoming(queue: PlayQueue, random: () => number = Math.random): PlayQueue {
  const head = queue.items.slice(0, queue.index + 1)
  const tail = queue.items.slice(queue.index + 1)
  if (tail.length < 2) {
    return queue
  }
  return { items: [...head, ...shuffleQueueItems(tail, random)], index: queue.index }
}

/**
 * The item to play after the current one, or null to stop.
 * - `ended`: the song ran out. "one" repeats it, "all" wraps round.
 * - `manual`: the listener asked for the next song; "one" then acts like
 *   "all", since pressing Next to hear the same song again would be absurd.
 */
export function resolveNextIndex(
  length: number,
  index: number,
  repeat: RepeatMode,
  reason: "ended" | "manual",
): number | null {
  if (length <= 0 || index < 0 || index >= length) {
    return null
  }
  if (reason === "ended" && repeat === "one") {
    return index
  }
  if (index + 1 < length) {
    return index + 1
  }
  if (repeat === "off") {
    return null
  }
  // Wrapping a one-song queue by hand would only restart it.
  return reason === "manual" && length === 1 ? null : 0
}

/** The item before the current one; wraps only when the queue repeats. */
export function resolvePreviousIndex(length: number, index: number, repeat: RepeatMode): number | null {
  if (length <= 0 || index < 0 || index >= length) {
    return null
  }
  if (index > 0) {
    return index - 1
  }
  return repeat === "off" || length === 1 ? null : length - 1
}

export function nextRepeatMode(mode: RepeatMode): RepeatMode {
  return REPEAT_MODES[(REPEAT_MODES.indexOf(mode) + 1) % REPEAT_MODES.length]
}

export function isRepeatMode(value: unknown): value is RepeatMode {
  return typeof value === "string" && (REPEAT_MODES as readonly string[]).includes(value)
}

// --- Storage ---------------------------------------------------------------

export type StoredPlayQueue = {
  queue: PlayQueue
  repeat: RepeatMode
}

const STORED_QUEUE_VERSION = 1

function isPositiveInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value > 0
}

/** Items as `[region, musicId, vocalId | 0]` tuples: a full list stays small. */
export function serializePlayQueue(queue: PlayQueue, repeat: RepeatMode): string {
  return JSON.stringify({
    v: STORED_QUEUE_VERSION,
    items: queue.items.map((item) => [item.region, item.musicId, item.vocalId ?? 0]),
    index: queue.index,
    repeat,
  })
}

/** Null for anything that is not a queue this build wrote; bad items are dropped one by one. */
export function parseStoredPlayQueue(raw: string | null | undefined): StoredPlayQueue | null {
  if (!raw) {
    return null
  }
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    return null
  }
  if (parsed == null || typeof parsed !== "object") {
    return null
  }
  const record = parsed as Record<string, unknown>
  if (record.v !== STORED_QUEUE_VERSION || !Array.isArray(record.items)) {
    return null
  }

  const storedIndex = typeof record.index === "number" && Number.isInteger(record.index) ? record.index : 0
  const items: QueueItem[] = []
  let startAt = 0
  record.items.forEach((entry, position) => {
    if (!Array.isArray(entry)) {
      return
    }
    const [region, musicId, vocalId] = entry as unknown[]
    if (typeof region !== "string" || !REGIONS.includes(region) || !isPositiveInteger(musicId)) {
      return
    }
    const item: QueueItem = {
      region: region as SekaiRegion,
      musicId,
      vocalId: isPositiveInteger(vocalId) ? vocalId : null,
    }
    if (position === storedIndex) {
      startAt = items.length
    }
    items.push(item)
  })
  if (items.length === 0) {
    return null
  }

  const queue = createPlayQueue(items, startAt)
  return { queue, repeat: isRepeatMode(record.repeat) ? record.repeat : "off" }
}
