import { afterEach, describe, expect, it, jest } from "bun:test"
import { clearAccountData, registerAccountData, sweepAccountData, type AccountDataStore } from "./account-data"

const DAY = 24 * 60 * 60 * 1000
const registered: Array<() => void> = []

function register(store: AccountDataStore) {
  registered.push(registerAccountData(store))
}

afterEach(() => {
  registered.splice(0).forEach((unregister) => unregister())
  jest.useRealTimers()
})

describe("account data", () => {
  it("clears every store, also when one of them fails", async () => {
    const cleared: string[] = []
    register({
      clear: () => {
        throw new Error("blocked storage")
      },
    })
    register({ clear: () => Promise.reject(new Error("no database")) })
    register({ clear: () => void cleared.push("cache") })
    await clearAccountData()
    expect(cleared).toEqual(["cache"])
  })

  it("does not hold a sign-out back for a database that never answers", async () => {
    jest.useFakeTimers()
    register({ clear: () => new Promise(() => undefined) })
    let over = false
    const done = clearAccountData().then(() => { over = true })
    jest.advanceTimersByTime(2000)
    await done
    expect(over).toBe(true)
  })

  it("sweeps other accounts and what is older than a month", async () => {
    const calls: Array<[string, number]> = []
    register({ clear: () => undefined })
    register({ clear: () => undefined, keepOnly: (userId, updatedBefore) => void calls.push([userId, updatedBefore]) })
    await sweepAccountData("user-1", 100 * DAY)
    expect(calls).toEqual([["user-1", 70 * DAY]])
  })
})
