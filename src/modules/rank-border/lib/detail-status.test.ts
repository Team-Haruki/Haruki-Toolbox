import { expect, test } from "bun:test"
import { resolveDetailStatus, resolveRankingPeriod } from "./detail-status"

test("the badge says where the subject stands", () => {
  const toneOf = (input: Partial<Parameters<typeof resolveDetailStatus>[0]>) =>
    resolveDetailStatus({ isLine: false, notRanked: false, rank: null, ...input })?.labelKey.split(".").at(-1)
  expect(toneOf({ isLine: true, rank: 50 })).toBe("lineTracked")
  expect(toneOf({ notRanked: true })).toBe("notRanked")
  expect(toneOf({ rank: 100 })).toBe("inTop100")
  expect(toneOf({ rank: 101 })).toBe("outsideTop100")
  expect(toneOf({})).toBeUndefined()
})

test("a chapter has its own period, and what it lacks comes from the event", () => {
  const event = { startAt: 10, aggregateAt: 90, closedAt: 95 }
  expect(resolveRankingPeriod(event, null)).toEqual({ startAt: 10, endAt: 90 })
  expect(resolveRankingPeriod(event, { chapterStartAt: 20, aggregateAt: 30 })).toEqual({ startAt: 20, endAt: 30 })
  expect(resolveRankingPeriod(event, { chapterStartAt: 20, aggregateAt: null })).toEqual({ startAt: 20, endAt: 90 })
  expect(resolveRankingPeriod({ ...event, aggregateAt: null }, null).endAt).toBe(95)
  expect(resolveRankingPeriod(null, null)).toEqual({ startAt: null, endAt: null })
})
