import { expect, test } from "bun:test"
import { buildDailyColumns, buildDailyRows, buildHolderColumns, buildHolderRows } from "./detail-tables"
import { trackerSeat } from "./overview-test-support"
import { normalizeRankBorderOverview, type RankBorderTracePoint } from "./rank-border"

const t = (key: string, named?: Record<string, unknown>) =>
  [key.split(".").at(-1), ...Object.values(named ?? {})].join(" ")
const day = new Date(2026, 9, 20, 12).getTime() / 1000
const point = (timestamp: number, score: number, userId = "a"): RankBorderTracePoint =>
  ({ rank: 5, userId, score, timestamp }) as RankBorderTracePoint
const texts = (rows: ReturnType<typeof buildDailyRows>) => rows.map((row) => row.cells.map((cell) => cell.text))

const trace = [
  point(day, 1_000),
  point(day + 60, 1_500),
  point(day + 24 * 3600, 2_500, "b"),
  point(day + 24 * 3600 + 120, 3_500, "b"),
]

test("a player's day has its games, a seat's day only its movement", () => {
  const player = buildDailyRows(trace, false, t)
  expect(texts(player).map((cells) => cells.slice(1))).toEqual([
    ["+2,000", "2", "minutes 2", "1,000", "#5", "3,500"],
    ["+500", "1", "-", "500", "#5", "1,500"],
  ])
  // The bars compare the days with the best one.
  expect(player.map((row) => row.cells[1]?.meter)).toEqual([1, 0.25])
  expect(texts(buildDailyRows(trace, true, t)).map((cells) => cells.slice(1))).toEqual([["+2,000", "2", "3,500"], ["+500", "1", "1,500"]])
  for (const seatView of [true, false]) {
    expect(buildDailyColumns(seatView, t)).toHaveLength(buildDailyRows(trace, seatView, t)[0]!.cells.length)
  }
  expect(buildDailyRows([], false, t)).toEqual([])
})

test("holders are named while they are on the board, and the present one is still counting", () => {
  const rows = buildHolderRows({
    trace: trace.map((entry) => ({ ...entry, userId: entry.userId === "a" ? "gone-player-id" : entry.userId })),
    overview: normalizeRankBorderOverview({ topRankings: [trackerSeat({ rank: 5, userId: "b", score: 1, name: "<#ff0000>Bea" })] }),
    dataNow: day + 24 * 3600 + 3600,
    t,
    linkTo: (target) => target.kind === "user" ? `/${target.userId}` : null,
  })
  expect(rows).toHaveLength(2)
  expect(rows.map((row) => row.cells[0])).toEqual([
    { text: "Bea", to: "/b" },
    { text: "unnamed gone-p", to: "/gone-player-id" },
  ])
  expect(rows[0]?.cells[2]?.text).toStartWith("ongoing")
  expect(buildHolderColumns(t)).toHaveLength(rows[0]!.cells.length)
})
