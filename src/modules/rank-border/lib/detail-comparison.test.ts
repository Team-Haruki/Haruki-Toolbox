import { expect, test } from "bun:test"
import { buildComparisonRows, buildComparisonTargetOptions, comparisonColor, scopeTrace } from "./detail-comparison"
import { trackerSeat } from "./overview-test-support"
import { normalizeRankBorderOverview, type RankBorderTracePoint } from "./rank-border"
import { resolveTraceMetricStats } from "./trace-stats"

const START = 1_700_000_000
const trace = (...scores: number[]) =>
  scores.map((score, index) => ({ rank: 1, userId: "a", score, timestamp: START + index * 1800 }) as RankBorderTracePoint)

test("every comparison has its distance to the page's own target", () => {
  const own = trace(100, 200, 300)
  const entry = (id: string, records: RankBorderTracePoint[], extra = {}) =>
    ({ id, label: id, trace: records, current: null, loading: false, error: false, ...extra })
  const rows = buildComparisonRows({
    primary: { label: "own", score: 300, stats: resolveTraceMetricStats(own, own, 3600) },
    comparisons: [
      entry("ahead", trace(100, 1_300)),
      entry("behind", trace(100, 250)),
      entry("level", trace(300, 300)),
      entry("failed", [], { error: true }),
      // Still asking again after a failure: not an error yet.
      entry("loading", [], { error: true, loading: true }),
    ],
    intervalSeconds: 3600,
    window: null,
  })
  expect(rows.map((row) => [row.id, row.currentLabel, row.gapLabel, row.gapTone, row.error])).toEqual([
    ["primary", "300 pt", null, null, false],
    ["ahead", "1,300 pt", "1,000", "down", false],
    ["behind", "250 pt", "50", "up", false],
    ["level", "300 pt", null, null, false],
    ["failed", "-", null, null, true],
    ["loading", "-", null, null, false],
  ])
  expect(rows[0]).toMatchObject({ color: null, removable: false, hourlySpeedLabel: "+200 pt/h" })
  expect(rows[1]).toMatchObject({ color: comparisonColor(0), removable: true })
})

test("a picked hour narrows a trace", () => {
  const records = trace(1, 2, 3, 4)
  expect(scopeTrace(records, null)).toBe(records)
  const window = { start: START + 3600, end: START + 7200, label: "", anchorTimestamp: null }
  expect(scopeTrace(records, window).at(-1)?.score).toBe(4)
  expect(scopeTrace(records, window).length).toBeLessThan(records.length)
})

test("the page's own seat, line and player are not offered", () => {
  const overview = normalizeRankBorderOverview({
    topRankings: [
      { rank: 1, userId: "a", score: 3, name: "<#ff0000>Ann" },
      { rank: 2, userId: "b", score: 2 },
      { rank: 3, userId: "c", score: 1 },
    ].map(trackerSeat),
    borderLines: [{ rank: 200, score: 1, timestamp: 1 }, { rank: 300, score: 1, timestamp: 1 }],
  })
  const own = new Set(["rank:2", "user:c", "line:300"])
  const options = buildComparisonTargetOptions(overview, (kind, query) => own.has(`${kind}:${query}`), (key) => key)
  expect(options.map((option) => [option.value, option.label])).toEqual([["rank:1", "#1 Ann"], ["line:200", "T200"]])
  expect(options[0]?.keywords).toContain("Ann")
  expect(buildComparisonTargetOptions(null, () => false, (key) => key)).toEqual([])
})
