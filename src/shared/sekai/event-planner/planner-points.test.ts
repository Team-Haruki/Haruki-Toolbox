import { describe, expect, it } from "bun:test"
import { parseEventPlannerPointInput, resolveEventPlannerDailyPoint } from "./planner-points"

describe("parseEventPlannerPointInput", () => {
  it("parses plain integers", () => {
    expect(parseEventPlannerPointInput("25000")).toEqual({ value: 25_000, invalid: false })
    expect(parseEventPlannerPointInput("0")).toEqual({ value: 0, invalid: false })
  })

  it("parses suffixed values from the Go command", () => {
    expect(parseEventPlannerPointInput("1000w")).toEqual({ value: 10_000_000, invalid: false })
    expect(parseEventPlannerPointInput("120万")).toEqual({ value: 1_200_000, invalid: false })
    expect(parseEventPlannerPointInput("1.5亿")).toEqual({ value: 150_000_000, invalid: false })
    expect(parseEventPlannerPointInput("25k")).toEqual({ value: 25_000, invalid: false })
    expect(parseEventPlannerPointInput("2億")).toEqual({ value: 200_000_000, invalid: false })
    expect(parseEventPlannerPointInput("120萬")).toEqual({ value: 1_200_000, invalid: false })
  })

  it("treats w/k suffixes case-insensitively", () => {
    expect(parseEventPlannerPointInput("3W")).toEqual({ value: 30_000, invalid: false })
    expect(parseEventPlannerPointInput("1.5K")).toEqual({ value: 1_500, invalid: false })
  })

  it("strips separators and spaces", () => {
    expect(parseEventPlannerPointInput("1,000,000")).toEqual({ value: 1_000_000, invalid: false })
    expect(parseEventPlannerPointInput("1_000")).toEqual({ value: 1_000, invalid: false })
    expect(parseEventPlannerPointInput("1，000")).toEqual({ value: 1_000, invalid: false })
    expect(parseEventPlannerPointInput(" 12 000 w ")).toEqual({ value: 120_000_000, invalid: false })
  })

  it("rounds half up to an integer", () => {
    expect(parseEventPlannerPointInput("2.5")).toEqual({ value: 3, invalid: false })
    expect(parseEventPlannerPointInput("1.25k")).toEqual({ value: 1_250, invalid: false })
    expect(parseEventPlannerPointInput("0.00005万")).toEqual({ value: 1, invalid: false })
  })

  it("treats empty input as absent, not invalid", () => {
    expect(parseEventPlannerPointInput("")).toEqual({ value: null, invalid: false })
    expect(parseEventPlannerPointInput("   ")).toEqual({ value: null, invalid: false })
  })

  it("rejects invalid or negative input", () => {
    expect(parseEventPlannerPointInput("abc")).toEqual({ value: null, invalid: true })
    expect(parseEventPlannerPointInput("-100")).toEqual({ value: null, invalid: true })
    expect(parseEventPlannerPointInput("w")).toEqual({ value: null, invalid: true })
    expect(parseEventPlannerPointInput("1.2.3")).toEqual({ value: null, invalid: true })
    expect(parseEventPlannerPointInput("10万w")).toEqual({ value: null, invalid: true })
    expect(parseEventPlannerPointInput("1e5")).toEqual({ value: null, invalid: true })
  })
})

describe("resolveEventPlannerDailyPoint", () => {
  const DAY = 86_400_000
  const startAt = 1_700_000_000_000
  const aggregateAt = startAt + 10 * DAY

  it("returns 0 for non-positive targets", () => {
    expect(resolveEventPlannerDailyPoint({
      targetPoint: 0,
      currentPoint: 0,
      currentPointKnown: false,
      startAt,
      aggregateAt,
      now: startAt + DAY,
    })).toBe(0)
    expect(resolveEventPlannerDailyPoint({
      targetPoint: -5,
      currentPoint: 0,
      currentPointKnown: false,
      startAt,
      aggregateAt,
      now: startAt + DAY,
    })).toBe(0)
  })

  it("returns 0 when the event window is empty or inverted", () => {
    expect(resolveEventPlannerDailyPoint({
      targetPoint: 1_000_000,
      currentPoint: 0,
      currentPointKnown: false,
      startAt,
      aggregateAt: startAt,
      now: startAt + DAY,
    })).toBe(0)
    expect(resolveEventPlannerDailyPoint({
      targetPoint: 1_000_000,
      currentPoint: 0,
      currentPointKnown: false,
      startAt,
      aggregateAt: startAt - DAY,
      now: startAt + DAY,
    })).toBe(0)
  })

  it("spreads the full target over the full duration before the event starts", () => {
    expect(resolveEventPlannerDailyPoint({
      targetPoint: 1_000_000,
      currentPoint: 400_000,
      currentPointKnown: true,
      startAt,
      aggregateAt,
      now: startAt - DAY,
    })).toBe(100_000)
  })

  it("spreads the full target over the full duration after the event ended", () => {
    expect(resolveEventPlannerDailyPoint({
      targetPoint: 1_000_000,
      currentPoint: 400_000,
      currentPointKnown: true,
      startAt,
      aggregateAt,
      now: aggregateAt + DAY,
    })).toBe(100_000)
  })

  it("spreads the full target when the current point is unknown mid-event", () => {
    expect(resolveEventPlannerDailyPoint({
      targetPoint: 1_000_000,
      currentPoint: 0,
      currentPointKnown: false,
      startAt,
      aggregateAt,
      now: startAt + 5 * DAY,
    })).toBe(100_000)
  })

  it("spreads the remaining points over the remaining time mid-event", () => {
    expect(resolveEventPlannerDailyPoint({
      targetPoint: 1_000_000,
      currentPoint: 400_000,
      currentPointKnown: true,
      startAt,
      aggregateAt,
      now: startAt + 5 * DAY,
    })).toBe(120_000)
  })

  it("uses ceiling on fractional remaining days", () => {
    expect(resolveEventPlannerDailyPoint({
      targetPoint: 1_000_000,
      currentPoint: 0,
      currentPointKnown: true,
      startAt,
      aggregateAt,
      now: aggregateAt - DAY / 2,
    })).toBe(2_000_000)
    expect(resolveEventPlannerDailyPoint({
      targetPoint: 100,
      currentPoint: 0,
      currentPointKnown: false,
      startAt,
      aggregateAt: startAt + 3 * DAY,
      now: startAt + DAY,
    })).toBe(Math.ceil(100 / 3))
  })

  it("returns 0 once the target is already reached mid-event", () => {
    expect(resolveEventPlannerDailyPoint({
      targetPoint: 1_000_000,
      currentPoint: 1_200_000,
      currentPointKnown: true,
      startAt,
      aggregateAt,
      now: startAt + 5 * DAY,
    })).toBe(0)
  })
})
