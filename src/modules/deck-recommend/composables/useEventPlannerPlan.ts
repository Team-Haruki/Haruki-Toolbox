import { computed, ref, watch, type Ref } from "vue"
import type { PlannerBrush } from "@/shared/sekai/event-planner/planner-calendar"
import { useEventPlannerStore } from "@/shared/stores/event-planner"

/** The plan with this key, saved while it is edited. */
export function useEventPlannerPlan(planKey: Readonly<Ref<string | null>>) {
  const plannerStore = useEventPlannerStore()
  const targetPointInput = ref("")
  const currentPointInput = ref("")
  const brushes = ref<PlannerBrush[]>([])
  const cells = ref<Record<string, string>>({})

  const storedPlan = computed(() => planKey.value == null ? null : plannerStore.getPlan(planKey.value))

  // Also when another tab saved a newer version of the plan on screen.
  watch([planKey, storedPlan], ([, plan]) => {
    targetPointInput.value = plan?.targetPointInput ?? ""
    currentPointInput.value = plan?.currentPointInput ?? ""
    brushes.value = plan?.brushes ?? []
    cells.value = plan?.cells ?? {}
  }, { immediate: true })

  // Putting a plan on screen runs this as well; the store saves nothing for it.
  watch([targetPointInput, currentPointInput, brushes, cells], () => {
    if (planKey.value == null) {
      return
    }
    plannerStore.savePlan(planKey.value, {
      targetPointInput: targetPointInput.value,
      currentPointInput: currentPointInput.value,
      brushes: brushes.value,
      cells: cells.value,
    })
  })

  return { targetPointInput, currentPointInput, brushes, cells }
}
