import { describe, expect, test } from "bun:test"
import {
  RESUME_MAX_AGE_MS,
  isWorthResuming,
  parseStoryResume,
  serializeStoryResume,
  storyStartIndex,
} from "@/modules/story/lib/story-resume"

const now = 1_800_000_000_000

describe("storyStartIndex", () => {
  test("an episode loaded again goes on from the line it had reached", () => {
    expect(storyStartIndex("event_1_01", null, { sid: "event_1_01", index: 42 })).toBe(42)
  })
  test("another episode starts at its first line", () => {
    expect(storyStartIndex("event_1_02", null, { sid: "event_1_01", index: 42 })).toBe(0)
    expect(storyStartIndex("event_1_02", null, null)).toBe(0)
  })
  test("the line the reader asked to continue from wins", () => {
    expect(storyStartIndex("event_1_01", 7, { sid: "event_1_01", index: 42 })).toBe(7)
    expect(storyStartIndex("event_1_01", 0, { sid: "event_1_01", index: 42 })).toBe(0)
  })
})

describe("parseStoryResume", () => {
  test("round-trips a record", () => {
    const raw = serializeStoryResume({ sid: "event_223_01", index: 42, at: now - 1000 })
    expect(parseStoryResume(raw, now)).toEqual({ sid: "event_223_01", index: 42, at: now - 1000 })
  })
  test("rejects junk, bad ids and negative lines", () => {
    expect(parseStoryResume(null, now)).toBeNull()
    expect(parseStoryResume("", now)).toBeNull()
    expect(parseStoryResume("{", now)).toBeNull()
    expect(parseStoryResume("[]", now)).toBeNull()
    expect(parseStoryResume(JSON.stringify({ sid: "<script>", index: 1, at: now }), now)).toBeNull()
    expect(parseStoryResume(JSON.stringify({ sid: "event_1_01", index: -1, at: now }), now)).toBeNull()
    expect(parseStoryResume(JSON.stringify({ sid: "event_1_01", index: 1.5, at: now }), now)).toBeNull()
    expect(parseStoryResume(JSON.stringify({ sid: "event_1_01", index: 1 }), now)).toBeNull()
  })
  test("forgets positions older than a month", () => {
    const old = JSON.stringify({ sid: "event_1_01", index: 10, at: now - RESUME_MAX_AGE_MS - 1 })
    expect(parseStoryResume(old, now)).toBeNull()
    const fresh = JSON.stringify({ sid: "event_1_01", index: 10, at: now - RESUME_MAX_AGE_MS + 1000 })
    expect(parseStoryResume(fresh, now)).not.toBeNull()
  })
})

describe("isWorthResuming", () => {
  test("only past the first lines", () => {
    expect(isWorthResuming(null)).toBe(false)
    expect(isWorthResuming({ sid: "a", index: 2, at: now })).toBe(false)
    expect(isWorthResuming({ sid: "a", index: 5, at: now })).toBe(true)
  })
})
