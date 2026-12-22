import { afterEach, beforeEach, describe, expect, it } from "bun:test"
import { createPinia, setActivePinia } from "pinia"
import { effectScope, nextTick, ref, type EffectScope } from "vue"
import { useEventPlannerStore } from "@/shared/stores/event-planner"
import { useEventPlannerPlan } from "./useEventPlannerPlan"

let scope: EffectScope

beforeEach(() => {
  setActivePinia(createPinia())
  scope = effectScope()
})

afterEach(() => scope.stop())

function open(key: string | null) {
  const planKey = ref(key)
  const plan = scope.run(() => useEventPlannerPlan(planKey))!
  return { planKey, plan, store: useEventPlannerStore() }
}

describe("the plan on screen", () => {
  it("saves nothing while events are only looked at", async () => {
    const { planKey, plan, store } = open("a")
    plan.targetPointInput.value = "100w"
    await nextTick()
    const saved = JSON.stringify(store.plans)

    for (const key of ["b", "c", null, "a", "b"]) {
      planKey.value = key
      await nextTick()
      await nextTick()
    }
    expect(JSON.stringify(store.plans)).toBe(saved)
    expect(Object.keys(store.plans)).toEqual(["a"])
  })

  it("puts each event's own plan back and saves an edit under the event it was made for", async () => {
    const { planKey, plan, store } = open("a")
    plan.cells.value = { 0: "rest" }
    await nextTick()
    planKey.value = "b"
    await nextTick()
    expect(plan.cells.value).toEqual({})
    plan.targetPointInput.value = "5"
    await nextTick()
    planKey.value = "a"
    await nextTick()

    expect([plan.targetPointInput.value, plan.cells.value]).toEqual(["", { 0: "rest" }])
    expect(store.getPlan("a")).toMatchObject({ targetPointInput: "", cells: { 0: "rest" } })
    expect(store.getPlan("b")).toMatchObject({ targetPointInput: "5", cells: {} })
  })

  it("clears a plan for good", async () => {
    const { planKey, plan, store } = open("a")
    plan.cells.value = { 0: "rest" }
    await nextTick()
    plan.cells.value = {}
    await nextTick()
    planKey.value = "b"
    await nextTick()
    planKey.value = "a"
    await nextTick()
    expect(plan.cells.value).toEqual({})
    expect(store.getPlan("a")?.cells).toEqual({})
  })
})
