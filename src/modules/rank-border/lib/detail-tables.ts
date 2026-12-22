import type { RouteLocationRaw } from "vue-router"
import { formatNumberCN } from "@/lib/number-format"
import type { RankBorderDetailTargetInput } from "./detail-link"
import { formatDurationLabel, type Translate } from "./duration-label"
import type { RankBorderOverview, RankBorderTracePoint } from "./rank-border"
import { startOfLocalDay } from "./rank-border-chart"
import { formatDay, formatGrowth, formatMoment, formatRank } from "./rank-border-format"
import { plainPlayerName } from "./rich-name"
import { listHolderRuns, summarizeDays } from "./trace-insights"

/** The two figures tables of the detail page: day by day, and who held the seat. */

export type DetailTableColumn = {
  key: string
  label: string
  align?: "left" | "right"
  /** Dropped on a narrow panel; the essential columns stay. */
  wideOnly?: boolean
}

export type DetailTableCell = {
  text: string
  /** 0–1: draws a bar under the value so the rows compare at a glance. */
  meter?: number | null
  to?: RouteLocationRaw | null
}

export type DetailTableRow = {
  key: string | number
  cells: readonly DetailTableCell[]
}

export const HOLDER_LOG_LIMIT = 30

/** A seat (or border line) only moves; a player also plays games and rests. */
export function buildDailyColumns(seatView: boolean, t: Translate): DetailTableColumn[] {
  const column = (key: string, extra: Partial<DetailTableColumn> = {}): DetailTableColumn => ({
    key,
    label: t(`rankBorder.detail.daily.${key}`),
    align: "right",
    ...extra,
  })
  return seatView
    ? [column("date", { align: "left" }), column("growth"), column("updates", { wideOnly: true }), column("endScore")]
    : [
        column("date", { align: "left" }),
        column("gained"),
        column("games"),
        column("active", { wideOnly: true }),
        column("best", { wideOnly: true }),
        column("endRank"),
        column("endScore", { wideOnly: true }),
      ]
}

/** Latest day first. */
export function buildDailyRows(trace: readonly RankBorderTracePoint[], seatView: boolean, t: Translate): DetailTableRow[] {
  const days = summarizeDays(trace, startOfLocalDay)
  const top = Math.max(0, ...days.map((day) => day.gained))
  return days.reverse().map((day) => {
    const date = { text: formatDay(day.dayStart) }
    const gained = { text: formatGrowth(day.gained), meter: top > 0 ? day.gained / top : 0 }
    const games = { text: formatNumberCN(day.games) }
    const endScore = { text: formatNumberCN(day.endScore) }
    return {
      key: day.dayStart,
      cells: seatView
        ? [date, gained, games, endScore]
        : [
            date,
            gained,
            games,
            { text: day.activeSeconds > 0 ? formatDurationLabel(t, day.activeSeconds) : "-" },
            { text: day.bestPt > 0 ? formatNumberCN(day.bestPt) : "-" },
            { text: formatRank(day.endRank) },
            endScore,
          ],
    }
  })
}

export function buildHolderColumns(t: Translate): DetailTableColumn[] {
  return [
    { key: "player", label: t("rankBorder.detail.holderLog.player"), align: "left" },
    { key: "from", label: t("rankBorder.detail.holderLog.from"), align: "right" },
    { key: "held", label: t("rankBorder.detail.holderLog.held"), align: "right" },
    { key: "score", label: t("rankBorder.detail.holderLog.score"), align: "right", wideOnly: true },
  ]
}

export function buildHolderRows(input: {
  trace: readonly RankBorderTracePoint[]
  overview: RankBorderOverview | null
  /** Unix seconds the data is as of: how long the present holder has been there. */
  dataNow: number
  t: Translate
  linkTo: (target: RankBorderDetailTargetInput) => RouteLocationRaw | null
}): DetailTableRow[] {
  const { trace, overview, dataNow, t, linkTo } = input
  // The trace only carries ids; players still on the board lend their names.
  const names = new Map<string, string>()
  for (const entry of overview?.topRankings ?? []) {
    const name = plainPlayerName(entry.name)
    if (entry.userId && name) {
      names.set(entry.userId, name)
    }
  }
  return listHolderRuns(trace, HOLDER_LOG_LIMIT).map((run) => ({
    key: `${run.userId}:${run.from}`,
    cells: [
      {
        // Ids are long opaque tokens: a short prefix is enough to tell two holders apart.
        text: names.get(run.userId) ?? t("rankBorder.detail.holderLog.unnamed", { id: run.userId.slice(0, 6) }),
        to: linkTo({ kind: "user", userId: run.userId }),
      },
      { text: formatMoment(run.from) },
      {
        text: run.to != null
          ? formatDurationLabel(t, run.to - run.from)
          : t("rankBorder.detail.holderLog.ongoing", { duration: formatDurationLabel(t, Math.max(0, dataNow - run.from)) }),
      },
      { text: formatNumberCN(run.score) },
    ],
  }))
}
