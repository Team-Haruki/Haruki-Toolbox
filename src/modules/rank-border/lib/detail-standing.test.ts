import { describe, expect, test } from "bun:test"
import {
  buildKeyLineRows,
  buildNeighbourRows,
  buildProjectionRivals,
  listFieldSpeeds,
  playerSpeed,
  type DetailStandingInput,
  type DetailSubject,
} from "./detail-standing"
import { trackerGrowth, trackerSeat } from "./overview-test-support"
import { normalizeRankBorderOverview } from "./rank-border"

/** The figures by name instead of the texts, so the tests do not follow the wording. */
const t = (key: string, named?: Record<string, unknown>) =>
  [key.split(".").at(-1), ...Object.values(named ?? {})].join(" ")
const linkTo = (target: { kind: string; rank?: number; userId?: string }) => `/${target.kind}/${target.rank ?? target.userId}`

const overview = normalizeRankBorderOverview({
  topRankings: [
    { rank: 1, userId: "first", score: 100_000 },
    { rank: 9, userId: "ninth", score: 52_000, name: "Nine" },
    { rank: 10, userId: "tenth", score: 50_000 },
    { rank: 11, userId: "eleventh", score: 47_000 },
    { rank: 20, userId: "twentieth", score: 30_000 },
    { rank: 100, userId: "last", score: 20_000 },
  ].map(trackerSeat),
  // T100 is both the last seat and a line.
  borderLines: [{ rank: 100, score: 20_000, timestamp: 1 }, { rank: 200, score: 10_000, timestamp: 1 }],
  topPlayerGrowths: [
    { rank: 9, userId: "ninth", growth: 1_000 },
    { rank: 11, userId: "eleventh", growth: 6_000 },
  ].map(trackerGrowth),
  topRankGrowths: [{ rank: 1, growth: 500 }, { rank: 9, growth: 99_999 }].map(trackerGrowth),
  borderGrowths: [{ rank: 200, growth: 300 }].map(trackerGrowth),
})
const seat = (rank: number) => overview.topRankings.find((entry) => entry.rank === rank)!

function standing(subject: Partial<DetailSubject> = {}): DetailStandingInput {
  return {
    subject: {
      isLine: false,
      rank: 10,
      name: "Ten",
      score: 50_000,
      speed: 3_000,
      previous: seat(9),
      next: seat(11),
      ...subject,
    },
    overview,
    t,
    linkTo,
  }
}

describe("neighbours", () => {
  test("sit on either side with their distance and the time to close it", () => {
    expect(buildNeighbourRows(standing())).toEqual([
      // 2000 pt at 3000 - 1000 pt/h: an hour. The player's own pace counts, not the seat's.
      { key: "above", rankLabel: "#9", name: "Nine", scoreLabel: "52,000", gapLabel: "+2,000", note: "catchUp hoursMinutes 1 0", current: false, to: "/user/ninth" },
      { key: "current", rankLabel: "#10", name: "Ten", scoreLabel: "50,000", gapLabel: null, note: null, current: true, to: null },
      { key: "below", rankLabel: "#11", name: "unknownPlayer", scoreLabel: "47,000", gapLabel: "−3,000", note: "caughtBy hoursMinutes 1 0", current: false, to: "/user/eleventh" },
    ])
  })

  test("a past hour has no pace to close the distance with", () => {
    expect(buildNeighbourRows(standing({ speed: null })).map((row) => row.note)).toEqual([null, null, null])
  })

  test("a border line has a rank and no name", () => {
    const rows = buildNeighbourRows(standing({
      isLine: true,
      rank: 200,
      name: null,
      score: 10_000,
      previous: overview.borderLines[0]!,
      next: null,
    }))
    expect(rows).toMatchObject([
      { rankLabel: "T100", name: null, to: "/line/100" },
      { rankLabel: "T200", name: null, current: true },
    ])
  })

  test("nothing to place without a rank or a score", () => {
    expect(buildNeighbourRows(standing({ rank: null }))).toEqual([])
    expect(buildNeighbourRows(standing({ score: null }))).toEqual([])
  })
})

describe("key lines", () => {
  test("are the next lines up and the nearest one down, without the neighbours", () => {
    expect(buildKeyLineRows(standing())).toEqual([
      { key: "above:1", label: "T1", gapLabel: "behind 50,000", note: "catchUp hoursMinutes 20 0", to: "/rank/1" },
      { key: "below:20", label: "T20", gapLabel: "ahead 20,000", note: null, to: "/rank/20" },
    ])
    expect(buildKeyLineRows({ ...standing(), overview: null })).toEqual([])
  })

  test("T100 appears once", () => {
    const rows = buildKeyLineRows(standing({ rank: 200, score: 10_000, previous: null, next: null }))
    expect(rows.map((row) => row.label)).toEqual(["T10", "T20", "T100"])
  })
})

test("the projection runs against the neighbours and the nearest line each way", () => {
  expect(buildProjectionRivals(standing())).toEqual([
    { key: "rank:9", label: "#9", name: "Nine", score: 52_000, speed: 1_000 },
    { key: "rank:11", label: "#11", name: null, score: 47_000, speed: 6_000 },
    { key: "rank:1", label: "T1", name: null, score: 100_000, speed: 500 },
    { key: "rank:20", label: "T20", name: null, score: 30_000, speed: null },
  ])
})

test("the pace field holds the players the overview tracks", () => {
  expect(listFieldSpeeds(overview)).toEqual([1_000, 6_000])
  expect(playerSpeed(overview, "ninth")).toBe(1_000)
  expect(playerSpeed(overview, "tenth")).toBeNull()
  expect(playerSpeed(null, "ninth")).toBeNull()
})
