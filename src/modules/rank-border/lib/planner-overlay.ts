import type { EventPlannerPlan } from "@/shared/stores/event-planner"
import { projectPlannerPoints } from "@/shared/sekai/event-planner/planner-calendar"
import { parseEventPlannerPointInput } from "@/shared/sekai/event-planner/planner-points"
import type { DetailChartOverlayValue } from "./detail-charts"

/** The lines an event plan draws on the score chart: where it ends, and the target it is for. */
export function buildPlannerOverlay(
  plan: Pick<EventPlannerPlan, "cells" | "brushes" | "currentPointInput" | "targetPointInput">,
  /** Unix seconds. */
  event: { startAt: number | null; aggregateAt: number | null },
  nowMs: number,
): DetailChartOverlayValue[] {
  const { summary, projected } = projectPlannerPoints({
    cells: plan.cells,
    brushes: plan.brushes,
    currentPoint: parseEventPlannerPointInput(plan.currentPointInput).value,
    now: nowMs,
    startAt: event.startAt != null ? event.startAt * 1000 : null,
    aggregateAt: event.aggregateAt != null ? event.aggregateAt * 1000 : null,
  })
  const targetPoint = parseEventPlannerPointInput(plan.targetPointInput).value
  return [
    ...(summary.plannedPoints > 0 ? [{ key: "planned" as const, value: projected }] : []),
    ...(targetPoint != null && targetPoint > 0 ? [{ key: "target" as const, value: targetPoint }] : []),
  ]
}
