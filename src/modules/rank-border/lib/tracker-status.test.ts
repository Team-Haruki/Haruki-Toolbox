import { expect, test } from "bun:test"
import { resolveTrackerStatus } from "./tracker-status"

const live = { replaying: false, freshness: "fresh", session: "signed-in", realtime: "ready" } as const
const labelOf = (input: Partial<Parameters<typeof resolveTrackerStatus>[0]>) =>
  resolveTrackerStatus({ ...live, ...input }).labelKey.replace("rankBorder.status.", "")

test("a healthy socket does not hide data that stopped moving", () => {
  expect(labelOf({})).toBe("liveWs")
  expect(labelOf({ freshness: "stale" })).toBe("stale")
  expect(labelOf({ freshness: "outdated" })).toBe("outdated")
  expect(labelOf({ freshness: "ended", session: "signed-out" })).toBe("ended")
  expect(labelOf({ freshness: "outdated", replaying: true })).toBe("replaying")
})

test("a signed-out visitor polls; until the session is known the page connects", () => {
  expect(labelOf({ session: "signed-out", realtime: "closed" })).toBe("pollingLoginForLive")
  expect(labelOf({ session: "pending", realtime: "closed" })).toBe("connecting")
  expect(labelOf({ realtime: "connecting" })).toBe("connecting")
  expect(labelOf({ realtime: "error" })).toBe("waitingWs")
})
