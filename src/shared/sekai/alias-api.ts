/**
 * Client of the public HarukiBot alias API (Haruki-Cloud): the community
 * nicknames the bot resolves songs and characters with. Every page goes
 * through it, so there is one address (`VITE_HARUKI_ALIAS_API_URL`) and one
 * cache.
 *
 * Nothing here rejects. A nickname nobody registered and a service that did
 * not answer both give no ids; `available` tells them apart, and only an
 * answer is kept for the next lookup.
 */

const REQUEST_TIMEOUT_MS = 4000
/** The API refuses longer aliases. */
const MAX_ALIAS_LENGTH = 100
const CACHE_LIMIT = 200

export type AliasType = "music" | "character"

export type AliasLookup = {
  /** Ids whose alias is exactly the query. */
  ids: readonly number[]
  /** False when the service could not be reached, so an empty `ids` means nothing. */
  available: boolean
}

const NO_MATCH: AliasLookup = { ids: [], available: true }
const UNAVAILABLE: AliasLookup = { ids: [], available: false }

const matchIds = new Map<string, Promise<readonly number[]>>()
const aliasLists = new Map<string, Promise<readonly string[]>>()

export function lookupAlias(type: AliasType, alias: string): Promise<AliasLookup> {
  const query = alias.trim()
  if (!query || query.length > MAX_ALIAS_LENGTH) {
    return Promise.resolve(NO_MATCH)
  }

  return shareRequest(matchIds, `${type}:${query}`, async () => {
    const data = await requestAliasData(`/alias/${type}/by-alias?alias=${encodeURIComponent(query)}`)
    return pickList(data.match_ids, (id): id is number => typeof id === "number" && Number.isFinite(id))
  }).then((ids) => ({ ids, available: true }), () => UNAVAILABLE)
}

/** All community aliases of a song; empty when it has none or the service is unavailable. */
export function fetchMusicAliases(musicId: number): Promise<readonly string[]> {
  if (!Number.isInteger(musicId) || musicId <= 0) {
    return Promise.resolve([])
  }

  return shareRequest(aliasLists, String(musicId), async () => {
    const data = await requestAliasData(`/alias/music/${musicId}`)
    return pickList(data.aliases, (alias): alias is string => typeof alias === "string" && alias.trim() !== "")
  }).catch(() => [])
}

/** One request per key; a failed one is forgotten so that the next call asks again. */
function shareRequest<T>(cache: Map<string, Promise<T>>, key: string, request: () => Promise<T>): Promise<T> {
  const known = cache.get(key)
  if (known) {
    return known
  }

  if (cache.size >= CACHE_LIMIT) {
    cache.delete(cache.keys().next().value ?? key)
  }
  const pending = request()
  cache.set(key, pending)
  pending.catch(() => {
    if (cache.get(key) === pending) {
      cache.delete(key)
    }
  })
  return pending
}

/** The `data` of an answer, empty when nothing is registered; throws when the service did not answer. */
async function requestAliasData(path: string): Promise<Record<string, unknown>> {
  const baseUrl = (import.meta.env.VITE_HARUKI_ALIAS_API_URL ?? "").trim().replace(/\/+$/, "")
  if (!baseUrl) {
    throw new Error("This build has no alias API address")
  }

  const response = await fetch(`${baseUrl}${path}`, { signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) })
  if (response.status === 404) {
    return {}
  }
  const body: unknown = response.ok ? await response.json() : null
  if (!isRecord(body) || body.status !== 200) {
    throw new Error(`Alias API answered with ${response.status}`)
  }
  return isRecord(body.data) ? body.data : {}
}

function pickList<T>(value: unknown, isItem: (item: unknown) => item is T): T[] {
  return Array.isArray(value) ? value.filter(isItem) : []
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null
}
