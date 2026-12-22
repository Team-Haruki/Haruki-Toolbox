import { describe, expect, test } from "bun:test"
import { trackerGrowth, trackerSeat, type TrackerSeat } from "./overview-test-support"
import { normalizeRankBorderOverview } from "./rank-border"
import {
  applyTop100Overview,
  buildSegmentRows,
  buildTop100Rows,
  emptyTop100State,
  findLineChanges,
  NO_CHANGES,
  restoreTop100State,
} from "./top100-overview"

function overview(seats: TrackerSeat[], playerGrowths: Array<{ rank: number; userId: string; growth: number }> = [], rankGrowths: Array<{ rank: number; growth: number }> = []) {
  return normalizeRankBorderOverview({
    topRankings: seats.map(trackerSeat),
    topPlayerGrowths: playerGrowths.map(trackerGrowth),
    topRankGrowths: rankGrowths.map(trackerGrowth),
  })
}

const HOUR = 3600
const rowOf = (rows: ReturnType<typeof buildTop100Rows>, rank: number) => rows.find((row) => row.rank === rank)!

describe("top 100 overview", () => {
  test("an empty overview keeps the shown ranking", () => {
    const { state } = applyTop100Overview(emptyTop100State(), overview([{ rank: 1, userId: "a", score: 100 }]), HOUR)
    expect(applyTop100Overview(state, overview([]), HOUR)).toEqual({ state, changes: NO_CHANGES })
  })

  test("keeps the newest sample of a rank", () => {
    const { state } = applyTop100Overview(emptyTop100State(), overview([
      { rank: 1, userId: "a", score: 200, timestamp: 1_700_000_010 },
      { rank: 1, userId: "b", score: 100, timestamp: 1_700_000_000 },
    ]), HOUR)
    expect(state.details.get(1)?.userId).toBe("a")
  })

  test("a sample without the profile keeps the name that was known", () => {
    const first = applyTop100Overview(emptyTop100State(), overview([{ rank: 1, userId: "a", score: 100, name: "Miku" }]), HOUR)
    const second = applyTop100Overview(first.state, overview([{ rank: 2, userId: "a", score: 110 }]), HOUR)
    expect(second.state.details.get(2)?.name).toBe("Miku")
    // Remembered entries bring their names along as well.
    const restored = restoreTop100State(first.state.details)
    expect(applyTop100Overview(restored, overview([{ rank: 1, userId: "a", score: 120 }]), HOUR).state.details.get(1)?.name).toBe("Miku")
  })

  test("shows new honors even when only their look changes", () => {
    const withBackground = (honorBackgroundId: number) => normalizeRankBorderOverview({
      topRankings: [{
        ...trackerSeat({ rank: 1, userId: "a", score: 100 }),
        userData: { userId: "a", profileHonors: [{ seq: 1, honorId: 1, honorLevel: 5, honorBackgroundId }] },
      }],
    })
    const first = applyTop100Overview(emptyTop100State(), withBackground(10101), HOUR)
    const second = applyTop100Overview(first.state, withBackground(10102), HOUR)
    expect(second.state.details.get(1)?.profileHonors[0]?.honorBackgroundId).toBe(10102)
  })

  test("marks a new score of a player, not a swap of ranks", () => {
    const first = applyTop100Overview(emptyTop100State(), overview([
      { rank: 1, userId: "a", score: 200 },
      { rank: 2, userId: "b", score: 100 },
    ]), HOUR)
    expect([...first.changes.scoreRanks]).toEqual([])
    const swapped = applyTop100Overview(first.state, overview([
      { rank: 1, userId: "b", score: 250 },
      { rank: 2, userId: "a", score: 200 },
    ]), HOUR)
    expect([...swapped.changes.scoreRanks]).toEqual([1])
  })

  test("nothing is marked between remembered entries and the first overview", () => {
    const seats = [{ rank: 1, userId: "a", score: 200 }]
    const { state } = applyTop100Overview(emptyTop100State(), overview(seats), HOUR)
    const back = applyTop100Overview(restoreTop100State(state.details), overview([{ rank: 1, userId: "a", score: 300 }]), HOUR)
    expect(back.changes).toEqual(NO_CHANGES)
    const next = applyTop100Overview(back.state, overview([{ rank: 1, userId: "a", score: 400 }]), HOUR)
    expect([...next.changes.scoreRanks]).toEqual([1])
  })

  test("growths count for the holder and for one window only", () => {
    const seats = [{ rank: 1, userId: "a", score: 200 }, { rank: 2, userId: "b", score: 100 }]
    const first = applyTop100Overview(emptyTop100State(), overview(seats, [
      { rank: 1, userId: "a", growth: 10 },
      { rank: 2, userId: "left", growth: 99 },
    ], [{ rank: 1, growth: 5 }]), HOUR)
    const rows = buildTop100Rows(first.state, new Map(), HOUR, NO_CHANGES)
    expect(rows).toHaveLength(100)
    expect([rowOf(rows, 1).displayGrowth, rowOf(rows, 1).displayRankGrowth, rowOf(rows, 2).displayGrowth]).toEqual([10, 5, null])
    expect(rowOf(rows, 3)).toMatchObject({ detail: null, score: null })
    // The page asks for another window: figures of the old one are not shown under its label.
    expect(rowOf(buildTop100Rows(first.state, new Map(), 900, NO_CHANGES), 1).displayGrowth).toBeNull()

    const sameWindow = applyTop100Overview(first.state, overview(seats, [{ rank: 1, userId: "a", growth: 20 }]), HOUR)
    expect([...sameWindow.changes.growthRanks]).toEqual([1])
    const otherWindow = applyTop100Overview(first.state, overview(seats, [{ rank: 1, userId: "a", growth: 20 }]), 900)
    expect([...otherWindow.changes.growthRanks]).toEqual([])
  })

  test("a row follows its player", () => {
    const { state } = applyTop100Overview(emptyTop100State(), overview([{ rank: 3, userId: "a", score: 1 }]), HOUR)
    const rows = buildTop100Rows(state, new Map(), HOUR, { scoreRanks: new Set([3]), growthRanks: new Set() })
    expect(rowOf(rows, 3)).toMatchObject({ key: "user:a", scoreChanged: true, growthChanged: false })
    expect(rowOf(rows, 4).key).toBe("rank:4")
  })
})

describe("border lines", () => {
  const { borderLines } = normalizeRankBorderOverview({
    borderLines: [{ rank: 100, score: 10, timestamp: 1 }, { rank: 200, score: 5, timestamp: 1 }],
  })
  const growths = (growth: number) => normalizeRankBorderOverview({ borderGrowths: [trackerGrowth({ rank: 200, growth })] }).borderGrowths

  test("T100 belongs to the board, the rest are rows", () => {
    const byRank = new Map(growths(7).map((growth) => [growth.rank, growth]))
    expect(buildSegmentRows(borderLines, byRank, { scoreRanks: new Set([200]), growthRanks: new Set() }))
      .toMatchObject([{ rank: 200, score: 5, growth: { growth: 7 }, scoreChanged: true, growthChanged: false }])
  })

  test("only a moved line is marked, and growths only within one window", () => {
    const before = { lines: borderLines, growths: growths(7), intervalSeconds: HOUR }
    const moved = { lines: borderLines.map((line) => line.rank === 200 ? { ...line, score: 6 } : line), growths: growths(8), intervalSeconds: HOUR }
    expect(findLineChanges(before, moved)).toEqual({ scoreRanks: new Set([200]), growthRanks: new Set([200]) })
    expect(findLineChanges(before, { ...moved, intervalSeconds: 900 }).growthRanks.size).toBe(0)
    expect(findLineChanges({ lines: [], growths: [], intervalSeconds: null }, moved)).toEqual(NO_CHANGES)
  })
})
