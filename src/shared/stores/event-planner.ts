import { ref } from "vue"
import { defineStore } from "pinia"
import { asRecord } from "@/lib/record-utils"
import type { PlannerBrush } from "@/shared/sekai/event-planner/planner-calendar"

export type EventPlannerPlan = {
  targetPointInput: string
  currentPointInput: string
  brushes: PlannerBrush[]
  /** Painted calendar cells: hour-start ms (as string) → brush id. */
  cells: Record<string, string>
  updatedAt: number
}

const MAX_STORED_PLANS = 20

function isPlan(value: unknown): value is EventPlannerPlan {
    const plan = asRecord(value)
    return plan !== null
        && typeof plan.targetPointInput === "string"
        && typeof plan.currentPointInput === "string"
        && Array.isArray(plan.brushes)
        && asRecord(plan.cells) !== null
        && Number.isFinite(plan.updatedAt)
}

/** The plans in a saved value (an older version or a hand edit can leave anything there). */
function readPlans(value: unknown): Record<string, EventPlannerPlan> {
    return Object.fromEntries(Object.entries(asRecord(value) ?? {}).filter((entry): entry is [string, EventPlannerPlan] => isPlan(entry[1])))
}

function hasSameContent(left: EventPlannerPlan, right: Omit<EventPlannerPlan, "updatedAt">): boolean {
    const content = ({ targetPointInput, currentPointInput, brushes, cells }: Omit<EventPlannerPlan, "updatedAt">) =>
        JSON.stringify([targetPointInput, currentPointInput, brushes, cells])
    return content(left) === content(right)
}

/** Nothing entered, nothing painted: an event that was only looked at, or a plan the player cleared. */
function isEmptyPlan(plan: Omit<EventPlannerPlan, "updatedAt">): boolean {
    return plan.targetPointInput.trim() === ""
        && plan.currentPointInput.trim() === ""
        && plan.brushes.length === 0
        && Object.keys(plan.cells).length === 0
}

/**
 * Persisted calendar plans of the event planner, keyed by
 * `accountKey|dataRegion|eventId` so switching pages (or events) never loses
 * an arranged calendar.
 */
export const useEventPlannerStore = defineStore("event-planner", () => {
    const plans = ref<Record<string, EventPlannerPlan>>({})

    function getPlan(key: string): EventPlannerPlan | null {
        return plans.value[key] ?? null
    }

    function savePlan(key: string, plan: Omit<EventPlannerPlan, "updatedAt">) {
        const saved = getPlan(key)
        // Opening a plan is not an edit: it must not win over a tab that did
        // edit it, nor take a slot for an event nobody planned. A plan the
        // player cleared stays, or another tab would bring the old one back.
        if (saved ? hasSameContent(saved, plan) : isEmptyPlan(plan)) {
            return
        }
        plans.value = prunePlans({
            ...plans.value,
            [key]: { ...plan, updatedAt: Date.now() },
        })
    }

    /**
     * Takes the plans another tab saved: the newer version of each. Plans are
     * only ever dropped by the limit, which drops the same ones again here.
     */
    function mergePlans(saved: unknown) {
        const newer = Object.entries(readPlans(asRecord(saved)?.plans))
            .filter(([key, plan]) => plan.updatedAt > (plans.value[key]?.updatedAt ?? 0))
        if (newer.length > 0) {
            plans.value = prunePlans({ ...plans.value, ...Object.fromEntries(newer) })
        }
    }

    function normalize() {
        plans.value = readPlans(plans.value)
    }

    /** Keeps storage bounded: the empty plans go first, then the ones touched longest ago. */
    function prunePlans(next: Record<string, EventPlannerPlan>): Record<string, EventPlannerPlan> {
        const entries = Object.entries(next)
        if (entries.length <= MAX_STORED_PLANS) {
            return next
        }

        entries.sort(([, a], [, b]) => Number(isEmptyPlan(a)) - Number(isEmptyPlan(b)) || b.updatedAt - a.updatedAt)
        return Object.fromEntries(entries.slice(0, MAX_STORED_PLANS))
    }

    return {
        plans,
        getPlan,
        savePlan,
        mergePlans,
        normalize,
    }
}, {
    persist: {
        pick: ["plans"],
        afterHydrate: ({ store }) => {
            store.normalize()
        },
    },
    takeSaved: (store, saved) => {
        store.mergePlans(saved)
    },
})
