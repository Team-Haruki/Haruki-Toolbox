import { onScopeDispose, watch } from "vue"
import { holdAppUpdate } from "@/lib/app-update-hold"

/** Keeps the tab from reloading into a new version on its own while `active` is true. */
export function useAppUpdateHold(active: () => boolean) {
  let release: (() => void) | null = null

  function drop() {
    release?.()
    release = null
  }

  watch(active, (value) => {
    if (value) {
      release ??= holdAppUpdate()
    } else {
      drop()
    }
  }, { immediate: true, flush: "sync" })
  onScopeDispose(drop)
}
