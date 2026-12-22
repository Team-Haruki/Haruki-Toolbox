import { ref, shallowRef, type Ref, type ShallowRef } from "vue"

export type LatestRequest<T, E = unknown> = {
  data: ShallowRef<T | null>
  /** True from the start: the first load belongs to the page's own setup. */
  loading: Ref<boolean>
  /** What the last load failed with, shown inline where the data would be: zeros would read as real data. */
  error: ShallowRef<E | null>
  load: () => Promise<void>
}

/**
 * One part of a page that loads on its own. Only its latest request lands, and
 * a failed one drops the previous data, so the part shows its error state
 * instead of figures that are no longer confirmed. Lists with pages have
 * `usePagedList`.
 */
export function useLatestRequest<T, E = unknown>(
  fetch: () => Promise<T>,
  describeFailure: (error: unknown) => E = (error) => error as E,
): LatestRequest<T, E> {
  const data = shallowRef<T | null>(null)
  const loading = ref(true)
  const error = shallowRef<E | null>(null)
  let latestRequest = 0

  async function load() {
    const request = ++latestRequest
    loading.value = true
    error.value = null
    try {
      const value = await fetch()
      if (request !== latestRequest) return
      data.value = value
    } catch (cause: unknown) {
      if (request !== latestRequest) return
      data.value = null
      error.value = describeFailure(cause)
    } finally {
      if (request === latestRequest) {
        loading.value = false
      }
    }
  }

  return { data, loading, error, load }
}
