import { afterEach, expect, jest, test } from "bun:test"
import { effectScope } from "vue"
import { useRetryWait } from "./useRetryWait"

const scope = effectScope()
afterEach(() => {
  scope.stop()
  jest.useRealTimers()
})

test("counts a wait down to zero, starting at the whole of it", () => {
  jest.useFakeTimers({ now: 1_000_000 })
  const { seconds, waiting, start } = scope.run(() => useRetryWait())!
  expect([seconds.value, waiting.value]).toEqual([0, false])

  jest.advanceTimersByTime(600)
  start(3)
  expect([seconds.value, waiting.value]).toEqual([3, true])
  jest.advanceTimersByTime(2_000)
  expect(seconds.value).toBe(2)
  jest.advanceTimersByTime(2_000)
  expect([seconds.value, waiting.value]).toEqual([0, false])
})
