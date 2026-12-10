import { nextTick, ref, type Ref, type ShallowRef } from "vue"

/**
 * Reordering a list of fixed-height rows by a grip: drag it (the row follows
 * the pointer, the rows it passes step aside, the list scrolls near its
 * edges) or press the arrow keys while it has focus. The fixed height is
 * what lets a drag be plain arithmetic.
 *
 * Markup: each row carries `data-reorder-key`, its grip `data-reorder-grip`
 * and `touch-none`, and the grip gets the five handlers.
 */

/** How close to the list's edge a drag starts scrolling it, and by how much per move. */
const EDGE_ZONE = 36
const EDGE_STEP = 14

export type RowDrag = { from: number; to: number; startY: number; startScroll: number; offset: number; key: string }

/** The nearest ancestor that scrolls vertically; the page itself when there is none. */
function findScroller(element: HTMLElement): HTMLElement {
  for (let node: HTMLElement | null = element; node; node = node.parentElement) {
    const overflow = getComputedStyle(node).overflowY
    if ((overflow === "auto" || overflow === "scroll") && node.scrollHeight > node.clientHeight) {
      return node
    }
  }
  return (document.scrollingElement as HTMLElement | null) ?? document.documentElement
}

export type RowReorder = {
  drag: Ref<RowDrag | null>
  handleGripDown: (event: PointerEvent, index: number) => void
  handleGripMove: (event: PointerEvent) => void
  handleGripUp: () => void
  handleGripCancel: () => void
  handleGripKey: (event: KeyboardEvent, index: number) => void
  /** The inline transform of the row at `index` during a drag. */
  rowShift: (index: number) => string | undefined
}

export function useRowReorder(options: {
  /** The element that holds the rows; it, or the nearest ancestor that scrolls, is scrolled near the edges. */
  list: Readonly<ShallowRef<HTMLElement | null>>
  rowHeight: number
  count: () => number
  keyOf: (index: number) => string
  move: (from: number, to: number) => void
}): RowReorder {
  const drag = ref<RowDrag | null>(null)
  let scroller: HTMLElement | null = null

  function handleGripDown(event: PointerEvent, index: number) {
    if (event.button !== 0 || !options.list.value) return
    event.preventDefault()
    ;(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId)
    scroller = findScroller(options.list.value)
    drag.value = { from: index, to: index, startY: event.clientY, startScroll: scroller.scrollTop, offset: 0, key: options.keyOf(index) }
  }

  /** False once the list changed under the drag: the row that was picked up is no longer at `from`. */
  function holds(state: RowDrag): boolean {
    return state.from < options.count() && options.keyOf(state.from) === state.key
  }

  function handleGripMove(event: PointerEvent) {
    const state = drag.value
    if (!state || !scroller) return
    if (!holds(state)) {
      drag.value = null
      return
    }
    // The page's own scroller has no box of its own: its edges are the viewport's.
    const page = scroller === document.scrollingElement
    const bounds = page ? { top: 0, bottom: window.innerHeight } : scroller.getBoundingClientRect()
    if (event.clientY < bounds.top + EDGE_ZONE) scroller.scrollTop -= EDGE_STEP
    else if (event.clientY > bounds.bottom - EDGE_ZONE) scroller.scrollTop += EDGE_STEP
    const offset = event.clientY - state.startY + (scroller.scrollTop - state.startScroll)
    const to = Math.min(options.count() - 1, Math.max(0, state.from + Math.round(offset / options.rowHeight)))
    drag.value = { ...state, offset, to }
  }

  function handleGripUp() {
    const state = drag.value
    drag.value = null
    if (state && state.to !== state.from && holds(state)) options.move(state.from, state.to)
  }

  function handleGripKey(event: KeyboardEvent, index: number) {
    const step = event.key === "ArrowUp" ? -1 : event.key === "ArrowDown" ? 1 : 0
    const target = index + step
    if (step === 0 || target < 0 || target >= options.count()) return
    event.preventDefault()
    const key = options.keyOf(index)
    options.move(index, target)
    // The row was re-rendered in its new place: keep the grip under the keys.
    void nextTick(() => {
      options.list.value
        ?.querySelector<HTMLElement>(`[data-reorder-key="${CSS.escape(key)}"] [data-reorder-grip]`)
        ?.focus()
    })
  }

  function rowShift(index: number): string | undefined {
    const state = drag.value
    if (!state) return undefined
    if (index === state.from) return `translateY(${state.offset}px)`
    if (state.from < state.to && index > state.from && index <= state.to) return `translateY(-${options.rowHeight}px)`
    if (state.from > state.to && index >= state.to && index < state.from) return `translateY(${options.rowHeight}px)`
    return undefined
  }

  return {
    drag,
    handleGripDown,
    handleGripMove,
    handleGripUp,
    handleGripCancel: () => { drag.value = null },
    handleGripKey,
    rowShift,
  }
}
