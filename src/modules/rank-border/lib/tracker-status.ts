import type { TrackerFreshnessState } from "./tracker-freshness"
import type { TrackerRealtimeState } from "./tracker-realtime"

export type TrackerStatusTone = "live" | "amber" | "red" | "muted"

export type TrackerStatus = {
  tone: TrackerStatusTone
  labelKey: string
}

/**
 * The status pill of the leaderboard. The age of the data comes before the
 * state of the socket: a collector that stopped keeps answering with its last
 * snapshot, however healthy the connection looks.
 */
export function resolveTrackerStatus(input: {
  replaying: boolean
  freshness: TrackerFreshnessState
  session: "pending" | "signed-in" | "signed-out"
  realtime: TrackerRealtimeState
}): TrackerStatus {
  if (input.replaying) {
    return { tone: "muted", labelKey: "rankBorder.status.replaying" }
  }
  if (input.freshness === "outdated") {
    return { tone: "red", labelKey: "rankBorder.status.outdated" }
  }
  if (input.freshness === "stale") {
    return { tone: "amber", labelKey: "rankBorder.status.stale" }
  }
  if (input.freshness === "ended") {
    return { tone: "muted", labelKey: "rankBorder.status.ended" }
  }
  // Signed-out visitors poll: the socket's ticket needs a session.
  if (input.session === "signed-out") {
    return { tone: "amber", labelKey: "rankBorder.status.pollingLoginForLive" }
  }
  if (input.session === "pending" || input.realtime === "connecting") {
    return { tone: "muted", labelKey: "rankBorder.status.connecting" }
  }
  return input.realtime === "ready"
    ? { tone: "live", labelKey: "rankBorder.status.liveWs" }
    : { tone: "amber", labelKey: "rankBorder.status.waitingWs" }
}
