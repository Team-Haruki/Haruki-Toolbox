import type {
  RankBorderGrowth,
  RankBorderLatest,
  RankBorderLine,
  RankBorderOverview,
  RankBorderTopPlayerGrowth,
  RankBorderUserProfile,
} from "./rank-border"
import { PERSONAL_COLLECTION_LIMIT, TOP_100_RANKS } from "./rank-border-constants"
import type { RankBorderLineRow, RankBorderSegmentRow } from "./rank-border-types"

/** The top 100 as shown, by rank. */
export type Top100State = {
  details: ReadonlyMap<number, RankBorderLatest>
  /** Growth of the player who holds the rank. */
  playerGrowths: ReadonlyMap<number, RankBorderGrowth>
  /** Growth of the rank itself, whoever held it. */
  rankGrowths: ReadonlyMap<number, RankBorderGrowth>
  /** The window both growths cover; null before the first overview. */
  intervalSeconds: number | null
  /** What is known about every player seen so far: a sample may come without the profile. */
  profiles: ReadonlyMap<string, RankBorderUserProfile>
}

/** Border lines (T100 and below) with the growths of one window. */
export type BorderLineState = {
  lines: readonly RankBorderLine[]
  growths: readonly RankBorderGrowth[]
  intervalSeconds: number | null
}

/** Ranks whose shown value differs from the last refresh, for the one-shot highlight. */
export type RankBorderChanges = {
  scoreRanks: ReadonlySet<number>
  growthRanks: ReadonlySet<number>
}

export const NO_CHANGES: RankBorderChanges = { scoreRanks: new Set(), growthRanks: new Set() }

export function emptyTop100State(): Top100State {
  return {
    details: new Map(),
    playerGrowths: new Map(),
    rankGrowths: new Map(),
    intervalSeconds: null,
    profiles: new Map(),
  }
}

/** A state showing remembered entries, without growths, until the first overview arrives. */
export function restoreTop100State(details: ReadonlyMap<number, RankBorderLatest>): Top100State {
  return { ...emptyTop100State(), details, profiles: collectProfiles(new Map(), [...details.values()]) }
}

/**
 * The state after one more overview. An overview without any ranking keeps
 * what is shown: the tracker answers with an empty list while it restarts.
 */
export function applyTop100Overview(
  previous: Top100State,
  overview: Pick<RankBorderOverview, "topRankings" | "topPlayerGrowths" | "topRankGrowths">,
  intervalSeconds: number,
): { state: Top100State; changes: RankBorderChanges } {
  const entries = latestEntryOfEachRank(overview.topRankings)
  if (entries.length === 0 && previous.details.size > 0) {
    return { state: previous, changes: NO_CHANGES }
  }

  const profiles = collectProfiles(previous.profiles, entries)
  const details = new Map(entries.map((entry) => {
    const profile = entry.userId ? profiles.get(entry.userId) : null
    return [entry.rank, profile ? { ...entry, ...mergeProfile(entry, profile) } : entry]
  }))
  const playerGrowths = new Map(overview.topPlayerGrowths
    .filter((growth) => isGrowthOfHolder(growth, details.get(growth.rank)))
    .map((growth): [number, RankBorderGrowth] => [growth.rank, growth]))
  const rankGrowths = new Map(overview.topRankGrowths.map((growth) => [growth.rank, growth]))
  // Remembered entries are not what the person was just looking at: their
  // difference to the first overview is no live change.
  const live = previous.intervalSeconds != null
  // Growths over two different windows say nothing about each other.
  const comparable = previous.intervalSeconds === intervalSeconds

  return {
    state: { details, playerGrowths, rankGrowths, intervalSeconds, profiles },
    changes: {
      scoreRanks: live ? changedScores(previous.details, details) : new Set(),
      growthRanks: comparable
        ? new Set([
            ...changedGrowths(previous.playerGrowths, playerGrowths),
            ...changedGrowths(previous.rankGrowths, rankGrowths),
          ])
        : new Set(),
    },
  }
}

/** Border lines whose score or growth moved between two refreshes. */
export function findLineChanges(previous: BorderLineState, next: BorderLineState): RankBorderChanges {
  const previousScores = new Map(previous.lines.map((line) => [line.rank, line.score]))
  const previousGrowths = previous.intervalSeconds === next.intervalSeconds
    ? new Map(previous.growths.map((growth) => [growth.rank, growth.growth]))
    : new Map<number, number | null>()
  return {
    scoreRanks: new Set(next.lines
      .filter((line) => previousScores.has(line.rank) && previousScores.get(line.rank) !== line.score)
      .map((line) => line.rank)),
    growthRanks: new Set(next.growths
      .filter((growth) => previousGrowths.has(growth.rank) && previousGrowths.get(growth.rank) !== growth.growth)
      .map((growth) => growth.rank)),
  }
}

export function mergeChanges(left: RankBorderChanges, right: RankBorderChanges): RankBorderChanges {
  return {
    scoreRanks: new Set([...left.scoreRanks, ...right.scoreRanks]),
    growthRanks: new Set([...left.growthRanks, ...right.growthRanks]),
  }
}

/** One row per rank of the top 100, empty ranks included; `intervalSeconds` is the window the page shows. */
export function buildTop100Rows(
  state: Top100State,
  lineGrowths: ReadonlyMap<number, RankBorderGrowth>,
  intervalSeconds: number,
  changes: RankBorderChanges,
): RankBorderLineRow[] {
  const showsGrowths = state.intervalSeconds === intervalSeconds
  return TOP_100_RANKS.map((rank) => {
    const detail = state.details.get(rank) ?? null
    const growth = showsGrowths ? state.playerGrowths.get(rank) ?? null : null
    const rankGrowth = (showsGrowths ? state.rankGrowths.get(rank) : null) ?? lineGrowths.get(rank) ?? null
    const growthChanged = changes.growthRanks.has(rank)
    return {
      key: top100RowKey(rank, detail),
      rank,
      score: detail?.score ?? null,
      timestamp: detail?.timestamp ?? null,
      growth,
      rankGrowth,
      displayGrowth: growth?.growth ?? null,
      displayRankGrowth: rankGrowth?.growth ?? null,
      detail,
      scoreChanged: changes.scoreRanks.has(rank),
      growthChanged,
      displayGrowthChanged: growthChanged,
      displayRankGrowthChanged: growthChanged,
      top100: rank <= PERSONAL_COLLECTION_LIMIT,
    }
  })
}

/** The border lines below the top 100. */
export function buildSegmentRows(
  lines: readonly RankBorderLine[],
  lineGrowths: ReadonlyMap<number, RankBorderGrowth>,
  changes: RankBorderChanges,
): RankBorderSegmentRow[] {
  return lines
    .filter((line) => line.rank > PERSONAL_COLLECTION_LIMIT)
    .map((line) => ({
      rank: line.rank,
      score: line.score,
      timestamp: line.timestamp,
      growth: lineGrowths.get(line.rank) ?? null,
      scoreChanged: changes.scoreRanks.has(line.rank),
      growthChanged: changes.growthRanks.has(line.rank),
    }))
}

/** A row follows its player when ranks swap; without one it stays with the rank. */
function top100RowKey(rank: number, detail: RankBorderLatest | null): string {
  const userId = detail?.userId?.trim()
  if (userId) {
    return `user:${userId}`
  }
  const name = detail?.name?.trim()
  return name ? `name:${name}` : `rank:${rank}`
}

function latestEntryOfEachRank(entries: readonly RankBorderLatest[]): RankBorderLatest[] {
  const byRank = new Map<number, RankBorderLatest>()
  for (const entry of entries) {
    const known = byRank.get(entry.rank)
    if (!known || (entry.timestamp ?? 0) > (known.timestamp ?? 0)) {
      byRank.set(entry.rank, entry)
    }
  }
  return [...byRank.values()].sort((a, b) => a.rank - b.rank)
}

/** A growth sample may still be about the player who held the rank before. */
function isGrowthOfHolder(growth: RankBorderTopPlayerGrowth, holder: RankBorderLatest | undefined): boolean {
  return !holder?.userId || holder.userId === growth.userId
}

/** Scores are compared per player, so a swap of ranks alone is no change. */
function changedScores(
  previous: ReadonlyMap<number, RankBorderLatest>,
  next: ReadonlyMap<number, RankBorderLatest>,
): Set<number> {
  const previousByKey = new Map([...previous].map(([rank, detail]) => [top100RowKey(rank, detail), detail.score]))
  return new Set([...next]
    .filter(([rank, detail]) => {
      const score = previousByKey.get(top100RowKey(rank, detail))
      return score != null && score !== detail.score
    })
    .map(([rank]) => rank))
}

function changedGrowths(
  previous: ReadonlyMap<number, RankBorderGrowth>,
  next: ReadonlyMap<number, RankBorderGrowth>,
): number[] {
  return [...next]
    .filter(([rank, growth]) => {
      const known = previous.get(rank)
      return known != null && !isSameGrowth(known, growth)
    })
    .map(([rank]) => rank)
}

function isSameGrowth(left: RankBorderGrowth, right: RankBorderGrowth): boolean {
  return left.growth === right.growth
    && left.scoreLatest === right.scoreLatest
    && left.scoreEarlier === right.scoreEarlier
    && left.timestampLatest === right.timestampLatest
    && left.timestampEarlier === right.timestampEarlier
}

function collectProfiles(
  known: ReadonlyMap<string, RankBorderUserProfile>,
  entries: readonly RankBorderLatest[],
): ReadonlyMap<string, RankBorderUserProfile> {
  const profiles = new Map(known)
  for (const entry of entries) {
    if (entry.userId && hasProfile(entry)) {
      profiles.set(entry.userId, mergeProfile(entry, profiles.get(entry.userId) ?? null))
    }
  }
  return profiles
}

function hasProfile(entry: RankBorderLatest): boolean {
  return entry.name != null
    || entry.cardId != null
    || entry.profileWord != null
    || entry.profileHonors.length > 0
    || entry.userPlayerFrames.length > 0
}

/** The newer sample wins field by field; what it leaves out stays as known. */
function mergeProfile(newer: RankBorderUserProfile, known: RankBorderUserProfile | null): RankBorderUserProfile {
  return {
    userId: newer.userId ?? known?.userId ?? null,
    name: newer.name ?? known?.name ?? null,
    cheerfulTeamId: newer.cheerfulTeamId ?? known?.cheerfulTeamId ?? null,
    cardId: newer.cardId ?? known?.cardId ?? null,
    cardLevel: newer.cardLevel ?? known?.cardLevel ?? null,
    cardMasterRank: newer.cardMasterRank ?? known?.cardMasterRank ?? null,
    cardSpecialTrainingStatus: newer.cardSpecialTrainingStatus ?? known?.cardSpecialTrainingStatus ?? null,
    cardDefaultImage: newer.cardDefaultImage ?? known?.cardDefaultImage ?? null,
    profileWord: newer.profileWord ?? known?.profileWord ?? null,
    profileHonors: newer.profileHonors.length > 0 ? newer.profileHonors : known?.profileHonors ?? [],
    userPlayerFrames: newer.userPlayerFrames.length > 0 ? newer.userPlayerFrames : known?.userPlayerFrames ?? [],
  }
}
