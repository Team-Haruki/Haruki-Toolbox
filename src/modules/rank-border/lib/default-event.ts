import type { RankBorderEventOption } from "./master-data-types"

/** The event the page opens on: the one whose ranking is running, else the latest one that has started. */
export function resolveDefaultEventId(
  options: ReadonlyArray<Pick<RankBorderEventOption, "value" | "startAt" | "aggregateAt">>,
  now = Math.floor(Date.now() / 1000),
): string | null {
  const active = options.find((option) =>
    option.startAt != null
    && option.aggregateAt != null
    && option.startAt <= now
    && option.aggregateAt >= now,
  )
  return active?.value ?? options[0]?.value ?? null
}
