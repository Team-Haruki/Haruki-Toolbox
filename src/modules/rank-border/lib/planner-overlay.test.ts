import { expect, test } from "bun:test"
import type { PlannerBrush } from "@/shared/sekai/event-planner/planner-calendar"
import { buildPlannerOverlay } from "./planner-overlay"

const HOUR_MS = 3_600_000
const startMs = new Date(2026, 9, 20, 15).getTime()
const event = { startAt: startMs / 1000, aggregateAt: startMs / 1000 + 10 * 3600 }
const brush: PlannerBrush = {
  id: "a",
  name: "a",
  color: "#000",
  pointsPerHour: 100,
  musicId: null,
  difficulty: null,
  eventPointPerPlay: null,
  playsPerHour: null,
  deckCardIds: [],
}
/** Four painted hours from the start of the event. */
const plan = {
  brushes: [brush],
  cells: Object.fromEntries([0, 1, 2, 3].map((hour) => [String(startMs + hour * HOUR_MS), "a"])),
  currentPointInput: "1000",
  targetPointInput: "5000",
}

test("hours already gone are part of the entered pt and are not added again", () => {
  expect(buildPlannerOverlay(plan, event, startMs + 2 * HOUR_MS + 1)).toEqual([
    { key: "planned", value: 1200 },
    { key: "target", value: 5000 },
  ])
})

test("the whole plan counts before the event starts", () => {
  expect(buildPlannerOverlay(plan, event, startMs - HOUR_MS)[0]).toEqual({ key: "planned", value: 1400 })
})

test("a plan with nothing left to play draws only its target, and no plan draws nothing", () => {
  expect(buildPlannerOverlay(plan, event, startMs + 5 * HOUR_MS)).toEqual([{ key: "target", value: 5000 }])
  expect(buildPlannerOverlay({ ...plan, cells: {}, targetPointInput: "" }, event, startMs)).toEqual([])
})
