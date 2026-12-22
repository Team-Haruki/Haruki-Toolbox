import { formatLocalizedDateTime } from "@/lib/date-time"
import { formatNumberCN } from "@/lib/number-format"
import { getI18nLocale } from "@/shared/i18n"
import { isSameLocalDay } from "./rank-border-chart"
import type { RankBorderChartMetric, RankBorderChartTimeDomain } from "./rank-border-types"

/** How the rank border pages write points, ranks and times; a missing value is "-". */

type MaybeNumber = number | null | undefined

export function formatPt(value: MaybeNumber) {
  return typeof value === "number" ? `${formatNumberCN(value)} pt` : "-"
}

/** A seat of the top 100: "#7". */
export function formatRank(value: MaybeNumber) {
  return typeof value === "number" ? `#${formatNumberCN(value)}` : "-"
}

/** A border line: "T1000". */
export function formatTargetRank(value: MaybeNumber) {
  return typeof value === "number" ? `T${value}` : "-"
}

export function formatGrowth(value: MaybeNumber) {
  return typeof value === "number" ? `${value > 0 ? "+" : ""}${formatNumberCN(value)}` : "-"
}

export function formatPerHour(value: MaybeNumber) {
  return typeof value === "number" ? `${formatGrowth(value)} pt/h` : "-"
}

/** Games per hour. */
export function formatLoopCount(value: MaybeNumber) {
  return typeof value === "number"
    ? `${new Intl.NumberFormat(getI18nLocale(), { maximumFractionDigits: 0 }).format(Math.max(0, Math.round(value)))}/h`
    : "-"
}

/** Unix seconds. Tracker samples are 10 s apart, so the second matters here. */
export function formatTimestamp(timestamp: MaybeNumber) {
  return timestamp ? formatLocalizedDateTime(timestamp * 1000, "dateTimeSeconds", "-") : "-"
}

function formatClock(timestamp: number, options: Intl.DateTimeFormatOptions) {
  return new Date(timestamp * 1000).toLocaleString(getI18nLocale(), { ...options, hourCycle: "h23" })
}

/** Day and time without the year: the event on the page gives it. */
export function formatMoment(timestamp: number) {
  return formatClock(timestamp, { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" })
}

export function formatMomentSeconds(timestamp: number) {
  return formatClock(timestamp, {
    month: "numeric",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  })
}

export function formatDay(timestamp: number) {
  return new Date(timestamp * 1000).toLocaleDateString(getI18nLocale(), {
    month: "numeric",
    day: "numeric",
    weekday: "short",
  })
}

/** An axis label: the hour alone when the axis covers one day. */
export function formatTimeTick(timestamp: number, timeDomain: RankBorderChartTimeDomain) {
  return formatClock(timestamp, isSameLocalDay(timeDomain.start, timeDomain.end)
    ? { hour: "2-digit", minute: "2-digit" }
    : { month: "numeric", day: "numeric", hour: "2-digit" })
}

export function formatChartTick(value: number, metric: RankBorderChartMetric) {
  if (metric === "rank") {
    return formatRank(value)
  }
  const compact = new Intl.NumberFormat(getI18nLocale(), { notation: "compact", maximumFractionDigits: 1 }).format(value)
  return metric === "speed" ? `${compact} pt/h` : `${compact} pt`
}
