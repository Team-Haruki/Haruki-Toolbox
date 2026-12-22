import { ref } from "vue"
import type { RankBorderTooltipState } from "../lib/rank-border-types"

const TOOLTIP_WIDTH = 240

/** The one tooltip of a rank border page; `RankBorderTooltip.vue` draws it beside the pointer. */
export function useRankBorderTooltip() {
  const tooltip = ref<RankBorderTooltipState>({ visible: false, x: 0, y: 0, label: "" })

  function showTooltip(event: MouseEvent, label: string) {
    tooltip.value = { visible: true, label, ...resolvePosition(event) }
  }

  function moveTooltip(event: MouseEvent) {
    if (tooltip.value.visible) {
      tooltip.value = { ...tooltip.value, ...resolvePosition(event) }
    }
  }

  function hideTooltip() {
    tooltip.value = { ...tooltip.value, visible: false }
  }

  return { tooltip, showTooltip, moveTooltip, hideTooltip }
}

function resolvePosition(event: MouseEvent) {
  const maxX = Math.max(12, window.innerWidth - TOOLTIP_WIDTH)
  return {
    x: Math.min(event.clientX + 12, maxX),
    y: Math.max(event.clientY - 10, 24),
  }
}
