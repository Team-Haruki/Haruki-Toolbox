import { describe, expect, it } from "bun:test"
import {
  EMPTY_PLAY_QUEUE,
  PLAY_QUEUE_LIMIT,
  appendToQueue,
  createPlayQueue,
  findQueueIndex,
  insertNextInQueue,
  moveInQueue,
  nextRepeatMode,
  parseStoredPlayQueue,
  playNowInQueue,
  removeFromQueue,
  resolveNextIndex,
  resolvePreviousIndex,
  serializePlayQueue,
  shuffleQueueItems,
  shuffleUpcoming,
  type PlayQueue,
  type QueueItem,
} from "./play-queue"

function song(musicId: number, overrides: Partial<QueueItem> = {}): QueueItem {
  return { region: "jp", musicId, vocalId: null, ...overrides }
}

function ids(queue: PlayQueue): number[] {
  return queue.items.map((item) => item.musicId)
}

function queueOf(musicIds: number[], index = 0): PlayQueue {
  return { items: musicIds.map((id) => song(id)), index }
}

describe("createPlayQueue", () => {
  it("drops repeats and starts at the requested song", () => {
    const queue = createPlayQueue([song(1), song(2), song(1), song(3)], 3)
    expect(ids(queue)).toEqual([1, 2, 3])
    expect(queue.index).toBe(2)
  })

  it("starts at the first occurrence when the start is itself a repeat", () => {
    const queue = createPlayQueue([song(1), song(2), song(1)], 2)
    expect(queue.index).toBe(0)
  })

  it("treats the same song on another server as a different item", () => {
    const queue = createPlayQueue([song(1), song(1, { region: "cn" })])
    expect(queue.items).toHaveLength(2)
  })

  it("is empty for no items", () => {
    expect(createPlayQueue([])).toBe(EMPTY_PLAY_QUEUE)
  })

  it("keeps the window holding the start when over the limit", () => {
    const many = Array.from({ length: PLAY_QUEUE_LIMIT + 50 }, (_, index) => song(index + 1))
    const early = createPlayQueue(many, 10)
    expect(early.items).toHaveLength(PLAY_QUEUE_LIMIT)
    expect(early.items[early.index].musicId).toBe(11)
    expect(early.items[0].musicId).toBe(1)

    const late = createPlayQueue(many, PLAY_QUEUE_LIMIT + 40)
    expect(late.items).toHaveLength(PLAY_QUEUE_LIMIT)
    expect(late.items[late.index].musicId).toBe(PLAY_QUEUE_LIMIT + 41)
  })
})

describe("insertNextInQueue", () => {
  it("slots new songs after the current one, in order", () => {
    const queue = insertNextInQueue(queueOf([1, 2, 3], 1), [song(8), song(9)])
    expect(ids(queue)).toEqual([1, 2, 8, 9, 3])
    expect(queue.index).toBe(1)
  })

  it("moves a song that was already waiting, from either side", () => {
    const queue = insertNextInQueue(queueOf([1, 2, 3, 4], 2), [song(1), song(4)])
    expect(ids(queue)).toEqual([2, 3, 1, 4])
    expect(queue.index).toBe(1)
  })

  it("leaves the current song alone", () => {
    const queue = queueOf([1, 2], 0)
    expect(insertNextInQueue(queue, [song(1)])).toBe(queue)
  })

  it("starts a queue when there was none", () => {
    expect(insertNextInQueue(EMPTY_PLAY_QUEUE, [song(5), song(6)])).toEqual({ items: [song(5), song(6)], index: 0 })
  })

  const numbered = (length: number) => Array.from({ length }, (_, index) => index + 1)

  it("drops the end of a full queue to make room", () => {
    const queue = insertNextInQueue(queueOf(numbered(PLAY_QUEUE_LIMIT), 5), [song(9001), song(9002)])
    expect(queue.items).toHaveLength(PLAY_QUEUE_LIMIT)
    expect(queue.index).toBe(5)
    expect(ids(queue).slice(4, 9)).toEqual([5, 6, 9001, 9002, 7])
    expect(queue.items.at(-1)?.musicId).toBe(PLAY_QUEUE_LIMIT - 2)
  })

  it("drops the oldest history when the current song is the last of a full queue", () => {
    const queue = insertNextInQueue(queueOf(numbered(PLAY_QUEUE_LIMIT), PLAY_QUEUE_LIMIT - 1), [song(9001), song(9002)])
    expect(queue.items).toHaveLength(PLAY_QUEUE_LIMIT)
    expect(queue.items[queue.index].musicId).toBe(PLAY_QUEUE_LIMIT)
    expect(ids(queue).slice(-3)).toEqual([PLAY_QUEUE_LIMIT, 9001, 9002])
    expect(queue.items[0].musicId).toBe(3)
  })

  it("fits a queue one short of the limit without dropping anything", () => {
    const queue = insertNextInQueue(queueOf(numbered(PLAY_QUEUE_LIMIT - 1), PLAY_QUEUE_LIMIT - 2), [song(9001)])
    expect(queue.items).toHaveLength(PLAY_QUEUE_LIMIT)
    expect(queue.index).toBe(PLAY_QUEUE_LIMIT - 2)
    expect(ids(queue).slice(-2)).toEqual([PLAY_QUEUE_LIMIT - 1, 9001])
    expect(queue.items[0].musicId).toBe(1)
  })

  it("keeps the current song and as many new ones as fit", () => {
    const many = Array.from({ length: PLAY_QUEUE_LIMIT + 10 }, (_, index) => song(9001 + index))
    const queue = insertNextInQueue(queueOf([1, 2, 3], 1), many)
    expect(queue.items).toHaveLength(PLAY_QUEUE_LIMIT)
    expect(queue.index).toBe(0)
    expect(ids(queue).slice(0, 2)).toEqual([2, 9001])
  })
})

describe("appendToQueue", () => {
  it("adds only what is missing", () => {
    const queue = appendToQueue(queueOf([1, 2], 1), [song(2), song(3), song(3)])
    expect(ids(queue)).toEqual([1, 2, 3])
    expect(queue.index).toBe(1)
  })

  it("returns the same queue when nothing is new", () => {
    const queue = queueOf([1, 2])
    expect(appendToQueue(queue, [song(1)])).toBe(queue)
  })
})

describe("playNowInQueue", () => {
  it("jumps to a queued song without moving it", () => {
    const queue = playNowInQueue(queueOf([1, 2, 3], 0), song(3))
    expect(ids(queue)).toEqual([1, 2, 3])
    expect(queue.index).toBe(2)
  })

  it("inserts a new song after the current one and makes it current", () => {
    const queue = playNowInQueue(queueOf([1, 2, 3], 1), song(9))
    expect(ids(queue)).toEqual([1, 2, 9, 3])
    expect(queue.index).toBe(2)
  })

  it("starts a one-song queue from nothing", () => {
    expect(playNowInQueue(EMPTY_PLAY_QUEUE, song(4))).toEqual({ items: [song(4)], index: 0 })
  })

  it("plays a new song from the last place of a full queue", () => {
    const full = Array.from({ length: PLAY_QUEUE_LIMIT }, (_, index) => index + 1)
    const queue = playNowInQueue(queueOf(full, PLAY_QUEUE_LIMIT - 1), song(9001))
    expect(queue.items).toHaveLength(PLAY_QUEUE_LIMIT)
    expect(queue.index).toBe(PLAY_QUEUE_LIMIT - 1)
    expect(queue.items[queue.index].musicId).toBe(9001)
    expect(queue.items[queue.index - 1].musicId).toBe(PLAY_QUEUE_LIMIT)
  })
})

describe("removeFromQueue", () => {
  it("keeps the current song current when an earlier one goes", () => {
    const queue = removeFromQueue(queueOf([1, 2, 3], 2), 0)
    expect(ids(queue)).toEqual([2, 3])
    expect(queue.items[queue.index].musicId).toBe(3)
  })

  it("moves on to the following song when the current one goes", () => {
    const queue = removeFromQueue(queueOf([1, 2, 3], 1), 1)
    expect(queue.items[queue.index].musicId).toBe(3)
  })

  it("falls back to the new last song when the last current one goes", () => {
    const queue = removeFromQueue(queueOf([1, 2, 3], 2), 2)
    expect(queue.items[queue.index].musicId).toBe(2)
  })

  it("empties out", () => {
    expect(removeFromQueue(queueOf([1]), 0)).toBe(EMPTY_PLAY_QUEUE)
  })

  it("ignores an index outside the queue", () => {
    const queue = queueOf([1, 2])
    expect(removeFromQueue(queue, 5)).toBe(queue)
  })
})

describe("moveInQueue", () => {
  it("follows the current song when it is the one moved", () => {
    const queue = moveInQueue(queueOf([1, 2, 3, 4], 0), 0, 2)
    expect(ids(queue)).toEqual([2, 3, 1, 4])
    expect(queue.index).toBe(2)
  })

  it("keeps the current song current when another crosses it", () => {
    const queue = moveInQueue(queueOf([1, 2, 3, 4], 1), 3, 0)
    expect(ids(queue)).toEqual([4, 1, 2, 3])
    expect(queue.items[queue.index].musicId).toBe(2)
  })

  it("clamps the target", () => {
    expect(ids(moveInQueue(queueOf([1, 2, 3]), 0, 99))).toEqual([2, 3, 1])
  })
})

describe("shuffle", () => {
  // Always picks the first candidate: a rotation, easy to predict.
  const first = () => 0

  it("keeps every item exactly once", () => {
    const shuffled = shuffleQueueItems([1, 2, 3, 4, 5])
    expect([...shuffled].sort()).toEqual([1, 2, 3, 4, 5])
  })

  it("does not touch the input", () => {
    const input = [1, 2, 3]
    shuffleQueueItems(input, first)
    expect(input).toEqual([1, 2, 3])
  })

  it("reshuffles only what is still to come", () => {
    const queue = shuffleUpcoming(queueOf([1, 2, 3, 4, 5], 1), first)
    expect(ids(queue).slice(0, 2)).toEqual([1, 2])
    expect(ids(queue).slice(2)).not.toEqual([3, 4, 5])
    expect([...ids(queue)].sort()).toEqual([1, 2, 3, 4, 5])
    expect(queue.index).toBe(1)
  })

  it("leaves a queue with under two upcoming songs alone", () => {
    const queue = queueOf([1, 2], 0)
    expect(shuffleUpcoming(queue)).toBe(queue)
  })
})

describe("resolveNextIndex", () => {
  it("advances inside the queue", () => {
    expect(resolveNextIndex(3, 0, "off", "ended")).toBe(1)
    expect(resolveNextIndex(3, 0, "off", "manual")).toBe(1)
  })

  it("stops at the end without repeat", () => {
    expect(resolveNextIndex(3, 2, "off", "ended")).toBeNull()
    expect(resolveNextIndex(3, 2, "off", "manual")).toBeNull()
  })

  it("wraps with repeat all", () => {
    expect(resolveNextIndex(3, 2, "all", "ended")).toBe(0)
    expect(resolveNextIndex(3, 2, "all", "manual")).toBe(0)
  })

  it("replays one song when it ends, but Next still moves on", () => {
    expect(resolveNextIndex(3, 1, "one", "ended")).toBe(1)
    expect(resolveNextIndex(3, 1, "one", "manual")).toBe(2)
    expect(resolveNextIndex(3, 2, "one", "manual")).toBe(0)
  })

  it("loops a single song on repeat all, and has no manual next", () => {
    expect(resolveNextIndex(1, 0, "all", "ended")).toBe(0)
    expect(resolveNextIndex(1, 0, "all", "manual")).toBeNull()
  })

  it("is null for an empty queue", () => {
    expect(resolveNextIndex(0, -1, "all", "ended")).toBeNull()
  })
})

describe("resolvePreviousIndex", () => {
  it("steps back, and wraps only when repeating", () => {
    expect(resolvePreviousIndex(3, 2, "off")).toBe(1)
    expect(resolvePreviousIndex(3, 0, "off")).toBeNull()
    expect(resolvePreviousIndex(3, 0, "all")).toBe(2)
    expect(resolvePreviousIndex(1, 0, "all")).toBeNull()
  })
})

describe("nextRepeatMode", () => {
  it("cycles off, all, one", () => {
    expect(nextRepeatMode("off")).toBe("all")
    expect(nextRepeatMode("all")).toBe("one")
    expect(nextRepeatMode("one")).toBe("off")
  })
})

describe("stored queue", () => {
  it("round-trips items, position and repeat", () => {
    const queue: PlayQueue = { items: [song(1), song(2, { region: "cn", vocalId: 7 }), song(3)], index: 1 }
    const restored = parseStoredPlayQueue(serializePlayQueue(queue, "all"))
    expect(restored).toEqual({ queue, repeat: "all" })
  })

  it("drops broken items and keeps the position on the surviving song", () => {
    const raw = JSON.stringify({
      v: 1,
      items: [["jp", 1, 0], ["mars", 2, 0], ["jp", -3, 0], "junk", ["en", 4, 9]],
      index: 4,
      repeat: "sometimes",
    })
    const restored = parseStoredPlayQueue(raw)
    expect(restored?.queue.items).toEqual([song(1), song(4, { region: "en", vocalId: 9 })])
    expect(restored?.queue.index).toBe(1)
    expect(restored?.repeat).toBe("off")
  })

  it("rejects what it did not write", () => {
    expect(parseStoredPlayQueue(null)).toBeNull()
    expect(parseStoredPlayQueue("{")).toBeNull()
    expect(parseStoredPlayQueue(JSON.stringify({ v: 2, items: [["jp", 1, 0]] }))).toBeNull()
    expect(parseStoredPlayQueue(JSON.stringify({ v: 1, items: [] }))).toBeNull()
  })

  it("finds a song by server and id", () => {
    const queue: PlayQueue = { items: [song(1), song(1, { region: "en" })], index: 0 }
    expect(findQueueIndex(queue, { region: "en", musicId: 1 })).toBe(1)
    expect(findQueueIndex(queue, { region: "kr", musicId: 1 })).toBe(-1)
  })
})
