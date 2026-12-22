import type { RouteLocationRaw } from "vue-router"
import { formatNumberCN } from "@/lib/number-format"
import { resolveQuickFactsDetailTarget, type RankBorderDetailTargetInput } from "./detail-link"
import { formatDurationLabel, type Translate } from "./duration-label"
import { OVERVIEW_KEY_SEATS, resolveCatchUpSeconds, resolveHourlySpeed } from "./overview-stats"
import {
  isRankBorderLatestResult,
  type RankBorderLatest,
  type RankBorderLine,
  type RankBorderOverview,
} from "./rank-border"
import { PERSONAL_COLLECTION_LIMIT } from "./rank-border-constants"
import { formatRank, formatTargetRank } from "./rank-border-format"
import { plainPlayerName } from "./rich-name"
import { resolveCushion, resolveMilestones } from "./trace-insights"

/**
 * Where the subject of a detail page stands: the seats beside it, the key
 * lines above and below, and how fast everybody is. Works from the overview
 * the page has loaded; nothing here fetches.
 */

type Entry = RankBorderLatest | RankBorderLine

export type DetailSubject = {
  /** A border line has no player of its own: its rank names it. */
  isLine: boolean
  /** Null while the subject holds no tracked rank. */
  rank: number | null
  name: string | null
  score: number | null
  /** Its own pt per hour right now; null when unknown, or while a past hour is selected. */
  speed: number | null
  previous: Entry | null
  next: Entry | null
}

export type DetailStandingInput = {
  subject: DetailSubject
  overview: RankBorderOverview | null
  t: Translate
  linkTo: (target: RankBorderDetailTargetInput) => RouteLocationRaw | null
}

export type DetailHeroNeighbour = {
  key: string
  rankLabel: string
  /** Player name, or null for a border line (the rank label says it all). */
  name: string | null
  scoreLabel: string
  /** Signed distance from the page's subject: "+37,440" above, "−42,715" below. */
  gapLabel: string | null
  /** Catch-up estimate at the current speeds, when there is one. */
  note: string | null
  current: boolean
  to: RouteLocationRaw | null
}

export type DetailHeroLine = {
  key: string
  label: string
  gapLabel: string
  note: string | null
  to: RouteLocationRaw | null
}

export type DashboardRival = {
  key: string
  /** "#4" for a seat, "T200" for a line. */
  label: string
  name: string | null
  score: number
  /** pt per hour over the page's interval; null when the overview has none. */
  speed: number | null
}

/** A seat's or border line's pace over the page's interval, from the overview's growth part. */
function seatSpeed(overview: RankBorderOverview | null, rank: number): number | null {
  return resolveHourlySpeed(
    overview?.topRankGrowths.find((entry) => entry.rank === rank)
    ?? overview?.borderGrowths.find((entry) => entry.rank === rank),
  )
}

/** A top-100 player's own pace; null for everybody else. */
export function playerSpeed(overview: RankBorderOverview | null, userId: string | null | undefined): number | null {
  return userId ? resolveHourlySpeed(overview?.topPlayerGrowths.find((entry) => entry.userId === userId)) : null
}

/** The player's own pace where the overview tracks it, else that of the seat. */
function entrySpeed(overview: RankBorderOverview | null, entry: Entry): number | null {
  const tracked = isRankBorderLatestResult(entry)
    && overview?.topPlayerGrowths.some((growth) => growth.userId === entry.userId)
  return tracked ? playerSpeed(overview, entry.userId) : seatSpeed(overview, entry.rank)
}

/** The top 100's own speeds over the interval. */
export function listFieldSpeeds(overview: RankBorderOverview | null): number[] {
  return (overview?.topPlayerGrowths ?? [])
    .map((entry) => resolveHourlySpeed(entry))
    .filter((speed): speed is number => speed != null && speed >= 0)
}

/** The seats and border lines people chase, without the ones in `except`. */
function listKeyLines(overview: RankBorderOverview, except: ReadonlySet<number | undefined | null>): RankBorderLine[] {
  const keySeats: readonly number[] = OVERVIEW_KEY_SEATS
  return [
    ...overview.topRankings.filter((entry) => keySeats.includes(entry.rank)),
    ...overview.borderLines.filter((line) => line.rank > PERSONAL_COLLECTION_LIMIT),
  ]
    .filter((line) => !except.has(line.rank))
    .map(({ rank, score, timestamp }) => ({ rank, score, timestamp }))
}

function catchUpNote(input: DetailStandingInput, side: "above" | "below", gap: number, otherSpeed: number | null) {
  const ownSpeed = input.subject.speed
  const seconds = side === "above"
    ? resolveCatchUpSeconds(gap, ownSpeed, otherSpeed)
    : resolveCatchUpSeconds(gap, otherSpeed, ownSpeed)
  if (seconds == null) {
    return null
  }
  return input.t(side === "above" ? "rankBorder.overview.facts.catchUp" : "rankBorder.overview.facts.caughtBy", {
    duration: formatDurationLabel(input.t, seconds),
  })
}

/** The subject between the seats (or lines) on either side. */
export function buildNeighbourRows(input: DetailStandingInput): DetailHeroNeighbour[] {
  const { subject, overview, t } = input
  const { rank, score } = subject
  if (rank == null || score == null) {
    return []
  }

  const build = (entry: Entry, side: "above" | "below"): DetailHeroNeighbour => {
    const player = isRankBorderLatestResult(entry) ? entry : null
    const gap = side === "above" ? entry.score - score : score - entry.score
    return {
      key: side,
      rankLabel: player ? formatRank(entry.rank) : formatTargetRank(entry.rank),
      name: player ? plainPlayerName(player.name) ?? t("rankBorder.result.unknownPlayer") : null,
      scoreLabel: formatNumberCN(entry.score),
      gapLabel: `${side === "above" ? "+" : "−"}${formatNumberCN(Math.abs(gap))}`,
      note: catchUpNote(input, side, gap, entrySpeed(overview, entry)),
      current: false,
      to: input.linkTo(player
        ? resolveQuickFactsDetailTarget({ kind: "rank", rank: entry.rank, userId: player.userId })
        : { kind: "line", rank: entry.rank }),
    }
  }

  return [
    ...(subject.previous ? [build(subject.previous, "above")] : []),
    {
      key: "current",
      rankLabel: subject.isLine ? formatTargetRank(rank) : formatRank(rank),
      name: subject.isLine ? null : subject.name ?? t("rankBorder.result.unknownPlayer"),
      scoreLabel: formatNumberCN(score),
      gapLabel: null,
      note: null,
      current: true,
      to: null,
    },
    ...(subject.next ? [build(subject.next, "below")] : []),
  ]
}

/** The next lines up (how far to T10, T50, T100…) and the nearest one down. */
export function buildKeyLineRows(input: DetailStandingInput): DetailHeroLine[] {
  const { subject, overview, t } = input
  if (!overview || subject.score == null) {
    return []
  }

  const build = (line: { rank: number; gap: number }, side: "above" | "below"): DetailHeroLine => ({
    key: `${side}:${line.rank}`,
    label: formatTargetRank(line.rank),
    gapLabel: t(side === "above" ? "rankBorder.detail.behind" : "rankBorder.detail.ahead", { gap: formatNumberCN(line.gap) }),
    note: catchUpNote(input, side, line.gap, seatSpeed(overview, line.rank)),
    to: input.linkTo({ kind: line.rank <= PERSONAL_COLLECTION_LIMIT ? "rank" : "line", rank: line.rank }),
  })

  // The seats beside the subject are already in the neighbour list.
  const lines = listKeyLines(overview, new Set([subject.rank, subject.previous?.rank, subject.next?.rank]))
  const above = resolveMilestones(subject.score, lines, 3).reverse()
  const cushion = resolveCushion(subject.score, lines)
  return [
    ...above.map((line) => build(line, "above")),
    ...(cushion ? [build(cushion, "below")] : []),
  ]
}

/** Who the subject is projected against: the seats beside it and the nearest key line each way. */
export function buildProjectionRivals({ subject, overview }: Pick<DetailStandingInput, "subject" | "overview">): DashboardRival[] {
  if (!overview || subject.score == null) {
    return []
  }

  const beside = [subject.previous, subject.next].filter((entry): entry is Entry =>
    entry != null && entry.rank !== subject.rank)
  const lines = listKeyLines(overview, new Set([subject.rank, ...beside.map((entry) => entry.rank)]))
  const nearest = [resolveMilestones(subject.score, lines, 1)[0], resolveCushion(subject.score, lines)]
    .map((milestone) => lines.find((line) => line.rank === milestone?.rank))
    .filter((line): line is RankBorderLine => line != null)

  return [...beside, ...nearest].map((entry) => {
    const player = isRankBorderLatestResult(entry) ? entry : null
    return {
      key: `rank:${entry.rank}`,
      label: player ? formatRank(entry.rank) : formatTargetRank(entry.rank),
      name: player ? plainPlayerName(player.name) : null,
      score: entry.score,
      speed: entrySpeed(overview, entry),
    }
  })
}
