import { expect, test } from "bun:test"
import { ref } from "vue"
import { combineSectionState, whenSettled } from "./catalog-section-state"

function resource(data: unknown, error: string | null = null, loading = false) {
  const calls = { reload: 0 }
  return {
    data: ref(data), error: ref(error), loading: ref(loading), refreshing: ref(loading), calls,
    reload: async () => { calls.reload += 1 },
  }
}

test("a section fails only when a resource has nothing to show", () => {
  expect(combineSectionState([resource([1]), resource([2])]).error.value).toBeNull()
  // A failed refresh keeps the data that is there.
  expect(combineSectionState([resource([1], "offline")]).error.value).toBeNull()
  expect(combineSectionState([resource([1]), resource(null, "HTTP 503")]).error.value).toBe("HTTP 503")
  expect(combineSectionState([resource(null, "HTTP 503", true)], () => false)).toMatchObject({
    error: { value: null }, loading: { value: false },
  })
})

test("a retry asks for every resource again", async () => {
  const resources = [resource(null, "HTTP 503"), resource([1])]
  const state = combineSectionState(resources)
  await state.reload()
  expect(resources.map(({ calls }) => calls.reload)).toEqual([1, 1])
  resources[0]!.loading.value = true
  expect(state.loading.value).toBe(true)
})

test("a resource that waits for others starts once each has data or has failed", () => {
  const first = resource(null)
  const second = resource(null)
  const settled = whenSettled(first, second)
  expect(settled.value).toBe(false)
  first.data.value = [1]
  expect(settled.value).toBe(false)
  second.error.value = "HTTP 503"
  expect(settled.value).toBe(true)
})
