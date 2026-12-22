import { describe, expect, mock, test } from "bun:test"
import { usePagedList } from "@/composables/usePagedList"

type Page = { items: string[]; total: number }

/** Answers the requests one by one, in the order and at the time the test chooses. */
function pendingPages() {
  const requests: { page: number; resolve: (page: Page) => void; reject: (error: Error) => void }[] = []
  const fetchPage = ({ page }: { page: number }) =>
    new Promise<Page>((resolve, reject) => requests.push({ page, resolve, reject }))
  return { requests, fetchPage }
}

describe("usePagedList", () => {
  test("only the latest request lands", async () => {
    const { requests, fetchPage } = pendingPages()
    const list = usePagedList<string>({ fetchPage })

    const first = list.load()
    const second = list.load()
    requests[1]!.resolve({ items: ["new"], total: 1 })
    expect(await second).toBe(true)
    requests[0]!.resolve({ items: ["old"], total: 1 })

    expect(await first).toBeUndefined()
    expect(list.items.value).toEqual(["new"])
    expect(list.loading.value).toBe(false)
  })

  test("a page behind the end loads the last page instead", async () => {
    const pages: number[] = []
    const list = usePagedList<string>({
      initialPage: 9,
      initialPageSize: 10,
      fetchPage: async ({ page }) => {
        pages.push(page)
        return { items: page > 2 ? [] : ["last"], total: 12 }
      },
    })

    expect(await list.load()).toBe(true)
    expect(pages).toEqual([9, 2])
    expect(list.items.value).toEqual(["last"])
    expect(list.loading.value).toBe(false)
  })

  test("a failure of the last page is reported like any other", async () => {
    const onError = mock(() => {})
    const list = usePagedList<string>({
      initialPage: 9,
      initialPageSize: 10,
      fetchPage: async ({ page }) => {
        if (page === 2) throw new Error("offline")
        return { items: [], total: 12 }
      },
      onError,
    })

    expect(await list.load()).toBe(false)
    expect(onError).toHaveBeenCalledTimes(1)

    list.page.value = 9
    await expect(list.load({ throwOnError: true, notifyOnError: false })).rejects.toThrow("offline")
  })
})
