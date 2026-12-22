import { isTimeoutError } from "@/lib/fetch-with-timeout"
import { asRecord } from "@/lib/record-utils"
import {
  formatRankBorderPathSegment,
  normalizeRankBorderOverview,
  normalizeRankBorderWebRankDetail,
  normalizeRankBorderWebUserDetail,
  normalizeTrackerEndpoint,
  type RankBorderOverview,
  type RankBorderTracePoint,
  type RankBorderWebRankDetail,
  type RankBorderWebUserDetail,
} from "../lib/rank-border"
import { TRACE_PAGE_LIMIT } from "../lib/rank-border-constants"
import { normalizeOptionalPositiveInteger, normalizePositiveInteger, normalizeTrackerVersion } from "./tracker-parse"
import {
  buildWebLeaderboardV2Path,
  fetchPrivateTrackerJson,
  fetchPublicTrackerJson,
  type RankBorderTrackerScope,
} from "./tracker-transport"

export type FetchRankBorderOverviewParams = RankBorderTrackerScope & {
  intervalSeconds: number
  /**
   * The parts of the live overview the view renders (default: all). Only
   * consulted for versioned reads; see `RANK_BORDER_LIVE_PART_RESOURCES`.
   */
  parts?: readonly RankBorderLivePart[]
}

/**
 * Independently cacheable slices of the live leaderboard. `status` (tracker
 * freshness) is per request and never versioned.
 */
export type RankBorderLivePart = "top100" | "borders" | "growths" | "status"

export const RANK_BORDER_LIVE_PARTS: readonly RankBorderLivePart[] = ["top100", "borders", "growths", "status"]

/** The overview fields each part owns. */
const RANK_BORDER_LIVE_PART_FIELDS = {
  top100: ["topRankings"],
  borders: ["borderLines"],
  growths: ["topPlayerGrowths", "topRankGrowths", "borderGrowths", "intervalSeconds"],
  status: ["status"],
} as const satisfies Record<RankBorderLivePart, ReadonlyArray<keyof RankBorderOverview>>

/**
 * The split versioned resource (path suffix under
 * `.../leaderboards/{total|world-bloom/{c}}/`) serving each part. All parts of
 * one view are fetched in parallel with the same `interval` and `v`, then
 * merged by field ownership. Trackers (or edge rules) without these routes
 * fall back to the deprecated `overview` for the rest of the session.
 */
const RANK_BORDER_LIVE_PART_RESOURCES: Record<RankBorderLivePart, string> = {
  top100: "top100",
  borders: "borders",
  growths: "growth",
  status: "status",
}

/** Per tracker endpoint: whether the split part resources are reachable. */
const trackerSplitPartsSupport = new Map<string, "yes" | "no">()

export type FetchRankBorderWebDetailParams = RankBorderTrackerScope & {
  intervalSeconds?: number | null
  includeTrace?: boolean
  includePlayerTrace?: boolean
  includeProfile?: boolean
  cursor?: number | null
  fetchAllTrace?: boolean
  limit?: number | null
}

export type FetchRankBorderWebUserDetailParams = FetchRankBorderWebDetailParams & {
  userId: string | number
}

export type FetchRankBorderPrivateWebDetailParams = FetchRankBorderWebUserDetailParams & {
  ownerId?: string | null
}

export type FetchRankBorderWebRankDetailParams = FetchRankBorderWebDetailParams & {
  rank: string | number
  /**
   * Called with the first page as soon as it arrives, before the remaining
   * trace pages are requested, so dependent reads (the seat holder's own
   * history) can start while the seat trace is still paging.
   */
  onFirstPage?: (detail: RankBorderWebRankDetail) => void
}

/**
 * Compact trace encoding, decoded back into rows by the normalizers. Older
 * trackers ignore the parameter and answer with rows.
 */
const TRACE_FORMAT = "columns"

export async function fetchRankBorderOverview(params: FetchRankBorderOverviewParams): Promise<RankBorderOverview> {
  const search = new URLSearchParams({ interval: String(normalizePositiveInteger(params.intervalSeconds)) })
  // Live reads use the split parts (versioned when the push carried a
  // version, short-cached otherwise); replay keeps the monolithic overview.
  return normalizeOptionalPositiveInteger(params.playbackAt) == null
    ? fetchLiveOverview({ ...params, version: normalizeTrackerVersion(params.version) }, search)
    : fetchMonolithicOverview(params, search)
}

/**
 * Live read of the parts a view needs: one GET per part resource, all with
 * the same `interval` and `v` (no `v` when the push carried none — a replica
 * catching up — which takes the short-cache path), merged into one overview.
 *
 * The split resources are the default. The first request doubles as the
 * capability probe: a 404 (older tracker, or the edge rule is not deployed)
 * or a network/CORS failure before the endpoint was ever seen serving parts
 * switches this endpoint to the monolithic `overview` for the session. Other
 * failures fall back to `overview` for this read only, except a timeout: the
 * same host would not answer that one in time either.
 */
async function fetchLiveOverview(params: FetchRankBorderOverviewParams, search: URLSearchParams): Promise<RankBorderOverview> {
  const supportKey = normalizeTrackerEndpoint(params.endpoint)
  if (trackerSplitPartsSupport.get(supportKey) !== "no") {
    try {
      const overview = await fetchLiveParts(params.parts?.length ? params.parts : RANK_BORDER_LIVE_PARTS, params, search)
      trackerSplitPartsSupport.set(supportKey, "yes")
      return overview
    } catch (error) {
      const missing = asRecord(error)?.status === 404
      const known = trackerSplitPartsSupport.get(supportKey) === "yes"
      if (params.signal?.aborted || isTimeoutError(error) || (known && !missing)) {
        throw error
      }
      if (missing || error instanceof TypeError) {
        trackerSplitPartsSupport.set(supportKey, "no")
      }
    }
  }

  return fetchMonolithicOverview(params, search)
}

async function fetchMonolithicOverview(params: FetchRankBorderOverviewParams, search: URLSearchParams): Promise<RankBorderOverview> {
  return normalizeRankBorderOverview(await fetchPublicTrackerJson(buildWebLeaderboardV2Path(params, "overview"), search, params))
}

async function fetchLiveParts(
  parts: readonly RankBorderLivePart[],
  scope: FetchRankBorderOverviewParams,
  search: URLSearchParams,
): Promise<RankBorderOverview> {
  const resources = Array.from(new Set(parts.map((part) => RANK_BORDER_LIVE_PART_RESOURCES[part])))
  const payloads = await Promise.all(resources.map(async (resource) =>
    normalizeRankBorderOverview(await fetchPublicTrackerJson(
      buildWebLeaderboardV2Path(scope, resource),
      search,
      // Status is per request and never immutable: read it unversioned.
      resource === RANK_BORDER_LIVE_PART_RESOURCES.status ? { ...scope, version: null } : scope,
    )),
  ))
  return mergeRankBorderLiveParts(parts, resources, payloads)
}

/** Merge part payloads: each overview field comes from the resource of the part that owns it. */
export function mergeRankBorderLiveParts(
  parts: readonly RankBorderLivePart[],
  resources: readonly string[],
  payloads: readonly RankBorderOverview[],
): RankBorderOverview {
  const byResource = new Map(resources.map((resource, index) => [resource, payloads[index]]))
  const merged: RankBorderOverview = normalizeRankBorderOverview(null)
  for (const part of parts) {
    const source = byResource.get(RANK_BORDER_LIVE_PART_RESOURCES[part])
    if (!source) {
      continue
    }
    for (const field of RANK_BORDER_LIVE_PART_FIELDS[part]) {
      Object.assign(merged, { [field]: source[field] })
    }
  }
  merged.status = payloads.find((payload) => payload?.status)?.status ?? null
  // All parts of one version share `meta.fetchedAt` (the data's as-of time);
  // the status resource's meta describes the request, so it is skipped.
  merged.asOf = resources
    .map((resource, index) => resource === RANK_BORDER_LIVE_PART_RESOURCES.status ? null : payloads[index]?.asOf ?? null)
    .find((value) => value != null) ?? null
  return merged
}

/** @internal Test hook: forget which trackers serve the split part resources. */
export function resetRankBorderSplitPartsSupport() {
  trackerSplitPartsSupport.clear()
}

export async function fetchRankBorderWebRankDetailV2(params: FetchRankBorderWebRankDetailParams): Promise<RankBorderWebRankDetail> {
  const fetchPage = async (page: FetchRankBorderWebRankDetailParams) => normalizeRankBorderWebRankDetail(await fetchPublicTrackerJson(
    buildWebLeaderboardV2Path(page, `details/rank/${normalizePositiveInteger(page.rank)}`),
    buildDetailQuery(page, ["includeTrace", "includePlayerTrace"]),
    page,
  ))

  const detail = await fetchPage(params)
  params.onFirstPage?.(detail)
  const [rankTrace, playerTrace] = await Promise.all([
    params.includeTrace
      ? withRemainingTrace(params, detail.rankTrace, async (page) =>
          (await fetchPage({ ...params, ...page, includePlayerTrace: false })).rankTrace)
      : detail.rankTrace,
    params.includePlayerTrace
      ? withRemainingTrace(params, detail.playerTrace, async (page) =>
          (await fetchPage({ ...params, ...page, includeTrace: false })).playerTrace)
      : detail.playerTrace,
  ])
  return { ...detail, rankTrace, playerTrace }
}

export async function fetchRankBorderWebUserDetailV2(params: FetchRankBorderWebUserDetailParams): Promise<RankBorderWebUserDetail> {
  return fetchUserDetail(params, (page) => fetchPublicTrackerJson(
    buildWebLeaderboardV2Path(page, `details/user/${formatRankBorderPathSegment(page.userId)}`),
    buildDetailQuery(page, ["includeTrace", "includeProfile"]),
    page,
  ))
}

/**
 * Own-account detail. Newer trackers honour `cursor` (rows strictly newer
 * than it) and `limit`; older ones ignore both and answer with the whole
 * history, so callers must merge incremental answers by timestamp.
 */
export async function fetchRankBorderPrivateWebUserDetailV2(params: FetchRankBorderPrivateWebDetailParams): Promise<RankBorderWebUserDetail> {
  const owner = String(params.ownerId ?? "").trim()
  return fetchUserDetail(params, (page) => {
    const search = buildDetailQuery(page, ["includeTrace", "includeProfile"])
    if (owner) {
      search.set("owner", owner)
    }
    return fetchPrivateTrackerJson(
      buildWebLeaderboardV2Path(page, `private/details/user/${formatRankBorderPathSegment(page.userId)}`),
      search,
      page,
    )
  })
}

async function fetchUserDetail(
  params: FetchRankBorderWebUserDetailParams,
  fetchPageJson: (page: FetchRankBorderWebUserDetailParams) => Promise<unknown>,
): Promise<RankBorderWebUserDetail> {
  const detail = normalizeRankBorderWebUserDetail(await fetchPageJson(params))
  if (!params.includeTrace) {
    return detail
  }
  const playerTrace = await withRemainingTrace(params, detail.playerTrace, async (page) =>
    normalizeRankBorderWebUserDetail(await fetchPageJson({ ...params, ...page, includeProfile: false })).playerTrace)
  return { ...detail, playerTrace }
}

function buildDetailQuery(
  params: FetchRankBorderWebDetailParams,
  flags: ReadonlyArray<"includeTrace" | "includePlayerTrace" | "includeProfile">,
): URLSearchParams {
  const search = new URLSearchParams()
  if (params.intervalSeconds != null) {
    search.set("interval", String(normalizePositiveInteger(params.intervalSeconds)))
  }
  for (const flag of flags) {
    search.set(flag, params[flag] ? "true" : "false")
  }
  if (params.includeTrace || params.includePlayerTrace) {
    search.set("traceFormat", TRACE_FORMAT)
  }
  const cursor = normalizeOptionalPositiveInteger(params.cursor)
  if (cursor != null) {
    search.set("cursor", String(cursor))
  }
  search.set("limit", String(resolveTracePageLimit(params)))
  return search
}

function resolveTracePageLimit(params: FetchRankBorderWebDetailParams): number {
  return Math.min(normalizeOptionalPositiveInteger(params.limit) ?? TRACE_PAGE_LIMIT, TRACE_PAGE_LIMIT)
}

/**
 * The whole trace when `fetchAllTrace` asks for it: `firstPage` and the pages
 * after it, each continuing from the timestamp of the last known row.
 */
async function withRemainingTrace(
  params: FetchRankBorderWebDetailParams,
  firstPage: RankBorderTracePoint[],
  fetchPage: (page: { cursor: number; limit: number }) => Promise<RankBorderTracePoint[]>,
): Promise<RankBorderTracePoint[]> {
  if (!params.fetchAllTrace || params.cursor != null) {
    return firstPage
  }

  const limit = resolveTracePageLimit(params)
  const records = [...firstPage]
  let pageLength = firstPage.length
  while (pageLength >= limit) {
    const cursor = records[records.length - 1].timestamp
    const page = await fetchPage({ cursor, limit })
    const newer = page.filter((record) => record.timestamp > cursor)
    records.push(...newer)
    pageLength = newer.length > 0 ? page.length : 0
  }
  return records
}
