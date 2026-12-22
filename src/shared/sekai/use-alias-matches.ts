import { onScopeDispose, ref, watch, type Ref } from "vue"
import { lookupAlias, type AliasType } from "./alias-api"

const LOOKUP_DEBOUNCE_MS = 250

export type AliasMatches = {
  /** Ids whose alias is exactly the query; those of the previous query while `pending`. */
  matchedIds: Ref<ReadonlySet<number>>
  /** True from query change until the alias lookup for it has settled. */
  pending: Ref<boolean>
  /**
   * The last lookup could not reach the alias API, so alias search is off
   * until one succeeds; callers say so instead of promising alias matches.
   */
  unavailable: Ref<boolean>
}

/** Debounced alias lookup bound to a search input. */
export function useAliasMatches(type: AliasType, query: Ref<string>): AliasMatches {
  const matchedIds = ref<ReadonlySet<number>>(new Set())
  const pending = ref(false)
  const unavailable = ref(false)
  let timer: ReturnType<typeof setTimeout> | null = null
  let generation = 0

  watch(query, (value) => {
    generation += 1
    if (timer != null) {
      clearTimeout(timer)
      timer = null
    }

    const trimmed = value.trim()
    if (!trimmed) {
      matchedIds.value = new Set()
      pending.value = false
      return
    }

    pending.value = true
    const current = generation
    timer = setTimeout(() => {
      void lookupAlias(type, trimmed).then((lookup) => {
        if (current === generation) {
          matchedIds.value = new Set(lookup.ids)
          unavailable.value = !lookup.available
          pending.value = false
        }
      })
    }, LOOKUP_DEBOUNCE_MS)
  }, { immediate: true })

  onScopeDispose(() => {
    if (timer != null) {
      clearTimeout(timer)
    }
  })

  return { matchedIds, pending, unavailable }
}
