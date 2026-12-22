/** Tracker answers for unit tests, in the shape the tracker sends them. */

export type TrackerSeat = { rank: number; userId: string; score: number; timestamp?: number; name?: string }

export const TRACKER_TIME = 1_700_000_000

export function trackerSeat({ name, ...seat }: TrackerSeat) {
  return {
    rankData: { timestamp: TRACKER_TIME, ...seat },
    userData: name ? { userId: seat.userId, name } : undefined,
  }
}

/** A growth over one hour. */
export function trackerGrowth<T extends { rank: number; growth: number }>(growth: T) {
  return {
    scoreLatest: growth.growth,
    scoreEarlier: 0,
    timestampLatest: TRACKER_TIME,
    timestampEarlier: TRACKER_TIME - 3600,
    timeDiff: 3600,
    ...growth,
  }
}
