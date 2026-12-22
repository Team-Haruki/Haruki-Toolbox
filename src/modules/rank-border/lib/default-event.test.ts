import { expect, test } from "bun:test"
import { resolveDefaultEventId } from "./default-event"

const event = (value: string, startAt: number | null, aggregateAt: number | null) => ({ value, startAt, aggregateAt })

test("opens on the running event, else on the latest one", () => {
  const ended = event("1", 100, 200)
  const running = event("2", 300, 400)
  expect(resolveDefaultEventId([event("3", 350, null), running, ended], 350)).toBe("2")
  expect(resolveDefaultEventId([running, ended], 500)).toBe("2")
  expect(resolveDefaultEventId([], 500)).toBeNull()
})
