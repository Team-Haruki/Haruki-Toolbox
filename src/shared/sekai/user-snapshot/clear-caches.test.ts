import { expect, mock, test } from "bun:test"

const storage = {
  length: 0, clear: () => undefined, getItem: () => null, key: () => null,
  removeItem: () => undefined, setItem: () => undefined,
}
Object.defineProperty(globalThis, "localStorage", { value: storage, configurable: true })
Object.defineProperty(globalThis, "sessionStorage", { value: storage, configurable: true })

const { clearGameAccountCaches } = await import("./clear-caches")

test("clears every cache of the user it was given", async () => {
  const first = mock(async () => undefined)
  const second = mock(async () => undefined)
  await clearGameAccountCaches("u-1", [first, second])
  expect(first).toHaveBeenCalledWith("u-1")
  expect(second).toHaveBeenCalledWith("u-1")
})

test("a cache that cannot be cleared does not keep the others, and is reported", async () => {
  const failure = new Error("IndexedDB is unavailable")
  const second = mock(async () => undefined)
  await expect(clearGameAccountCaches("u-1", [async () => { throw failure }, second])).rejects.toBe(failure)
  expect(second).toHaveBeenCalledTimes(1)
})
