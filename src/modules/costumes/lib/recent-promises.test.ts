import { expect, test } from "bun:test"
import { RecentPromises } from "./recent-promises"

test("keeps the recently asked lists and drops the oldest past the limit", async () => {
  const made: string[] = []
  const lists = new RecentPromises<string>(2)
  const get = (key: string) => lists.get(key, async () => {
    made.push(key)
    return key
  })
  await get("a")
  await get("b")
  await get("a")
  await get("c")
  expect(await get("a")).toBe("a")
  expect(made).toEqual(["a", "b", "c"])
  await get("b")
  expect(made).toEqual(["a", "b", "c", "b"])
})

test("does not keep a failed list", async () => {
  const lists = new RecentPromises<string>(2)
  await expect(lists.get("a", () => Promise.reject(new Error("offline")))).rejects.toThrow("offline")
  expect(await lists.get("a", async () => "back")).toBe("back")
})
