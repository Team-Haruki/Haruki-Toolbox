import { ref } from "vue"
import { usePagination } from "@/composables/usePagination"

type PagedData<T> = {
  items?: T[] | null
  total?: number | null
}

type LoadContext = {
  page: number
  pageSize: number
  requestId: number
}

type UsePagedListOptions<TItem, TResponse> = {
  initialPage?: number
  initialPageSize?: number
  fetchPage: (context: LoadContext) => Promise<TResponse>
  mapResponse?: (response: TResponse) => PagedData<TItem>
  onBeforeLoad?: () => void
  onSuccess?: (response: TResponse) => void | Promise<void>
  onError?: (error: unknown) => void | Promise<void>
}

type LoadOptions = {
  throwOnError?: boolean
  notifyOnError?: boolean
}

function defaultResponseMapper<TItem>(response: unknown): PagedData<TItem> {
  return response as PagedData<TItem>
}

export function usePagedList<TItem, TResponse = PagedData<TItem>>(
  options: UsePagedListOptions<TItem, TResponse>
) {
  const loading = ref(true)
  const items = ref<TItem[]>([])
  const {
    page,
    pageSize,
    total,
    totalPages,
    resetPage,
    prevPage: goPrevPage,
    nextPage: goNextPage,
    goToPage: goToPageInternal,
  } = usePagination(options.initialPage ?? 1, options.initialPageSize ?? 20)

  let latestRequestId = 0
  const mapResponse = options.mapResponse ?? defaultResponseMapper<TItem>

  async function load(loadOptions: LoadOptions = {}) {
    const requestId = ++latestRequestId
    const notifyOnError = loadOptions.notifyOnError ?? true
    loading.value = true

    try {
      options.onBeforeLoad?.()
      const response = await options.fetchPage({
        page: page.value,
        pageSize: pageSize.value,
        requestId,
      })
      if (requestId !== latestRequestId) return
      const pagedData = mapResponse(response)
      total.value = pagedData.total ?? 0
      if (page.value > totalPages.value) {
        page.value = totalPages.value
        // Not awaited: this request is no longer the latest, and what follows would
        // drop the answer of the one that is.
        return load(loadOptions)
      }

      items.value = pagedData.items ?? []
      if (options.onSuccess) {
        await options.onSuccess(response)
      }
      return true
    } catch (error: unknown) {
      if (requestId !== latestRequestId) return
      if (notifyOnError && options.onError) {
        await options.onError(error)
      }
      if (loadOptions.throwOnError) {
        throw error
      }
      return false
    } finally {
      if (requestId === latestRequestId) {
        loading.value = false
      }
    }
  }

  function prevPage() {
    const previousPage = page.value
    if (!goPrevPage()) return

    const targetPage = page.value
    void load().then((success) => {
      if (success === false && page.value === targetPage) {
        page.value = previousPage
      }
    })
  }

  function nextPage() {
    const previousPage = page.value
    if (!goNextPage()) return

    const targetPage = page.value
    void load().then((success) => {
      if (success === false && page.value === targetPage) {
        page.value = previousPage
      }
    })
  }

  function goToPage(target: number) {
    const previousPage = page.value
    if (!goToPageInternal(target)) return

    const targetPage = page.value
    void load().then((success) => {
      if (success === false && page.value === targetPage) {
        page.value = previousPage
      }
    })
  }

  function reloadFromFirstPage() {
    resetPage()
    void load()
  }

  return {
    loading,
    items,
    page,
    pageSize,
    total,
    totalPages,
    resetPage,
    load,
    prevPage,
    nextPage,
    goToPage,
    reloadFromFirstPage,
  }
}
