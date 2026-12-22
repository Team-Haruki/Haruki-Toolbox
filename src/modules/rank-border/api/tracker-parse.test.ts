import { describe, expect, it } from "bun:test"
import { normalizeTrackerVersion, parseRealtimeEvent, readTrackerError } from "./tracker-parse"

describe("tracker messages", () => {
  it("normalizes tracker versions", () => {
    expect(normalizeTrackerVersion(0)).toBe(0)
    expect(normalizeTrackerVersion(123)).toBe(123)
    expect(normalizeTrackerVersion("456")).toBe(456)
    expect(normalizeTrackerVersion(-1)).toBeNull()
    expect(normalizeTrackerVersion(1.5)).toBeNull()
    expect(normalizeTrackerVersion("12a")).toBeNull()
    expect(normalizeTrackerVersion(undefined)).toBeNull()
  })

  it("reads pushes, with a null version from trackers that predate it", () => {
    expect(parseRealtimeEvent({ type: "updated", server: "cn", eventId: 180, timestamp: 1_700_000_000, version: 77 }))
      .toEqual({ type: "updated", server: "cn", eventId: 180, timestamp: 1_700_000_000, version: 77 })
    expect(parseRealtimeEvent({ type: "updated", server: "cn", eventId: 180, timestamp: 1_700_000_001 }))
      .toMatchObject({ version: null })
    expect(parseRealtimeEvent({ type: "online", server: "cn", eventId: 180, online: { total: 9, topic: 3 } }))
      .toEqual({ type: "online", server: "cn", eventId: 180, online: { total: 9, topic: 3 } })
  })

  it("skips messages it does not know", () => {
    expect(parseRealtimeEvent({ type: "ready", subject: "someone" })).toBeNull()
    expect(parseRealtimeEvent({ type: "updated", server: "xx", eventId: 180 })).toBeNull()
    expect(parseRealtimeEvent({ type: "online", server: "cn", eventId: 180 })).toBeNull()
  })

  it("keeps the tracker's own text and the status of a refusal", async () => {
    const nested = await readTrackerError(Response.json({ error: { message: "event not tracked" } }, { status: 404 }), "Tracker request")
    expect([nested.message, nested.status]).toEqual(["event not tracked", 404])
    const empty = await readTrackerError(new Response("", { status: 502 }), "Tracker request")
    expect([empty.message, empty.status]).toEqual(["Tracker request failed: HTTP 502", 502])
  })
})
