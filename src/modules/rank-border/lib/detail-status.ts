import { PERSONAL_COLLECTION_LIMIT } from "./rank-border-constants"

export type DetailStatus = { labelKey: string; tone: "line" | "in" | "out" }

/** The badge beside the subject's name: a tracked line, or where the player stands. Null while unknown. */
export function resolveDetailStatus(input: { isLine: boolean; notRanked: boolean; rank: number | null }): DetailStatus | null {
  if (input.isLine) {
    return { labelKey: "rankBorder.result.lineTracked", tone: "line" }
  }
  if (input.notRanked) {
    return { labelKey: "rankBorder.result.notRanked", tone: "out" }
  }
  if (input.rank == null) {
    return null
  }
  return input.rank <= PERSONAL_COLLECTION_LIMIT
    ? { labelKey: "rankBorder.result.inTop100", tone: "in" }
    : { labelKey: "rankBorder.result.outsideTop100", tone: "out" }
}

type Period = { startAt: number | null; endAt: number | null }

/**
 * The time the leaderboard on the page covers, in unix seconds: the chapter's
 * in chapter mode, else the event's. It ends when the ranking settles.
 */
export function resolveRankingPeriod(
  event: { startAt: number | null; aggregateAt: number | null; closedAt: number | null } | null,
  chapter: { chapterStartAt: number | null; aggregateAt: number | null } | null,
): Period {
  return {
    startAt: chapter?.chapterStartAt ?? event?.startAt ?? null,
    endAt: chapter?.aggregateAt ?? event?.aggregateAt ?? event?.closedAt ?? null,
  }
}
