import { expect, test } from "bun:test"
import { useLatestRequest } from "@/composables/useLatestRequest"

function pendingRequests() {
  const requests: { resolve: (value: string) => void; reject: (error: Error) => void }[] = []
  const fetch = () => new Promise<string>((resolve, reject) => requests.push({ resolve, reject }))
  return { requests, fetch }
}

test("the answer or failure of an older request changes nothing", async () => {
  const { requests, fetch } = pendingRequests()
  const { data, loading, error, load } = useLatestRequest(fetch)
  expect(loading.value).toBe(true)

  const loads = [load(), load(), load()]
  requests[0]!.resolve("old")
  requests[1]!.reject(new Error("offline"))
  await Promise.all(loads.slice(0, 2))
  expect([data.value, error.value, loading.value]).toEqual([null, null, true])

  requests[2]!.resolve("new")
  await loads[2]
  expect([data.value, error.value, loading.value]).toEqual(["new", null, false])
})

test("a failed load drops the previous data and the next one the error", async () => {
  const { requests, fetch } = pendingRequests()
  const { data, error, load } = useLatestRequest(fetch, (cause) => `failed: ${(cause as Error).message}`)

  const first = load()
  requests[0]!.resolve("figures")
  await first
  const second = load()
  expect(data.value).toBe("figures")
  requests[1]!.reject(new Error("offline"))
  await second
  expect([data.value, error.value]).toEqual([null, "failed: offline"])

  void load()
  expect(error.value).toBeNull()
})
