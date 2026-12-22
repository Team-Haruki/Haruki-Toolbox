import { computed, ref } from "vue"
import { useNowTick } from "@/composables/useNowTick"

/** Counts down the time a refused request must not be sent again (`readRetryAfter`). */
export function useRetryWait() {
  const now = useNowTick(1000)
  const until = ref(0)
  const seconds = computed(() => Math.max(0, Math.ceil((until.value - now.value) / 1000)))
  const waiting = computed(() => seconds.value > 0)

  function start(wait: number) {
    // The shared tick can be up to a second old.
    now.value = Date.now()
    until.value = now.value + wait * 1000
  }

  return { seconds, waiting, start }
}
