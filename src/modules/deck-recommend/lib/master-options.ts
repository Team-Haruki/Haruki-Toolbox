import { normalizeCatalogRecords } from "@/shared/sekai/catalog"
import { resolveCharacterIconUrl } from "@/shared/sekai/data-sources"

export type SekaiGameCharacter = {
  id?: number
  firstName?: string
  givenName?: string
  firstNameEnglish?: string
  givenNameEnglish?: string
  unit?: string
}

/** What the World Bloom helpers need of an event; the rows of the events index have it. */
export type WorldBloomEvent = {
  id: number
  eventType: string | null
  startAt?: number | null
  aggregateAt?: number | null
  closedAt?: number | null
}

export type SekaiWorldBloom = {
  id?: number
  eventId?: number
  gameCharacterId?: number
  worldBloomChapterType?: string
  chapterNo?: number
  chapterStartAt?: number
  chapterEndAt?: number
  aggregateAt?: number
}

export type SekaiEventTotalPowerLimit = {
  id?: number
  eventId?: number
  upperTotalPower?: number
}

export type SekaiEventCardBonusLimit = {
  id?: number
  eventId?: number
  memberCountLimit?: number
}

export type SekaiEventSkillScoreUpLimit = {
  id?: number
  eventId?: number
  scoreUpRateLimit?: number
}

export type CharacterOption = {
  id: number
  value: string
  label: string
  unit: string | null
  iconUrl: string
}

export type CharacterRankOption = CharacterOption & {
  maxRank: number
}

export type MysekaiGateOption = {
  id: number
  value: string
  label: string
  unit: string | null
  maxLevel: number
}

export function buildCharacterOptions(gameCharacters: unknown): CharacterOption[] {
  return normalizeCatalogRecords(gameCharacters)
    .map((item: SekaiGameCharacter) => {
      const id = normalizePositiveNumber(item.id)
      if (!id) {
        return null
      }

      return {
        id,
        value: String(id),
        label: resolveCharacterName(item, id),
        unit: normalizeText(item.unit),
        iconUrl: resolveCharacterIconUrl(id),
      }
    })
    .filter((item): item is CharacterOption => item != null)
    .sort((a, b) => a.id - b.id)
}

export function buildCharacterRankOptions(masterData: Record<string, unknown> | null): CharacterRankOption[] {
  const maxRankMap = buildCharacterMaxRankMap(masterData?.characterRanks)
  return buildCharacterOptions(masterData?.gameCharacters)
    .map((option) => {
      const maxRank = maxRankMap.get(option.id)
      return maxRank
        ? {
            ...option,
            maxRank,
          }
        : null
    })
    .filter((option): option is CharacterRankOption => option != null)
}

export function buildMysekaiGateOptions(masterData: Record<string, unknown> | null): MysekaiGateOption[] {
  const maxLevelMap = buildMysekaiGateMaxLevelMap(masterData?.mysekaiGateLevels)
  const gates = Array.isArray(masterData?.mysekaiGates) ? masterData.mysekaiGates : []

  return gates
    .map((item) => {
      if (!isRecord(item)) {
        return null
      }

      const id = normalizePositiveNumber(item.id)
      const maxLevel = id ? maxLevelMap.get(id) : null
      if (!id || !maxLevel) {
        return null
      }

      return {
        id,
        value: String(id),
        label: resolveMysekaiGateName(item, id),
        unit: normalizeText(item.unit),
        maxLevel,
      }
    })
    .filter((option): option is MysekaiGateOption => option != null)
    .sort((a, b) => a.id - b.id)
}

export function resolveWorldBloomGameCharacterIds(
  eventId: string | number | null,
  events: readonly WorldBloomEvent[],
  worldBlooms: readonly SekaiWorldBloom[],
): number[] {
  const targetEventId = normalizeSelectNumber(eventId)
  if (!targetEventId || !isWorldBloomEvent(targetEventId, events)) {
    return []
  }

  const seen = new Set<number>()
  return worldBlooms
    .filter((item) =>
      item.eventId === targetEventId
      && item.worldBloomChapterType === "game_character"
      && normalizePositiveNumber(item.gameCharacterId),
    )
    .sort((a, b) => (normalizePositiveNumber(a.chapterNo) ?? 0) - (normalizePositiveNumber(b.chapterNo) ?? 0))
    .flatMap((item) => {
      const characterId = normalizePositiveNumber(item.gameCharacterId)
      if (!characterId || seen.has(characterId)) {
        return []
      }

      seen.add(characterId)
      return [characterId]
    })
}

export function resolveWorldBloomDefaultGameCharacterId(
  eventId: string | number | null,
  events: readonly WorldBloomEvent[],
  worldBlooms: readonly SekaiWorldBloom[],
  now = Date.now(),
): number | null {
  const targetEventId = normalizeSelectNumber(eventId)
  const characterIds = resolveWorldBloomGameCharacterIds(eventId, events, worldBlooms)
  if (!targetEventId || characterIds.length === 0 || !isEventActive(targetEventId, events, now)) {
    return characterIds[0] ?? null
  }

  const activeChapter = resolveWorldBloomGameCharacterChapters(targetEventId, events, worldBlooms)
    .find((chapter) => isWorldBloomChapterActive(chapter, now))
  return normalizePositiveNumber(activeChapter?.gameCharacterId) ?? characterIds[0] ?? null
}

export function resolveWorldBloomSupportDeckCount(
  eventId: string | number | null,
  worldBloomTurn: string | number | null = null,
): number {
  const turn = normalizeWorldBloomTurn(worldBloomTurn) ?? resolveWorldBloomTurnFromEventId(normalizeSelectNumber(eventId))

  switch (turn) {
    case 1:
      return 12
    case 2:
      return 20
    case 3:
      return 25
    default:
      return 25
  }
}

export function resolveEventTotalPowerLimit(
  eventId: string | number | null,
  items: unknown,
): number | null {
  const targetEventId = normalizeSelectNumber(eventId)
  if (!targetEventId || !Array.isArray(items)) {
    return null
  }

  const matched = items.find((item): item is SekaiEventTotalPowerLimit =>
    isRecord(item)
    && normalizePositiveNumber(item.eventId) === targetEventId
    && normalizePositiveNumber(item.upperTotalPower) != null,
  )
  return normalizePositiveNumber(matched?.upperTotalPower)
}

export function resolveEventCardBonusLimit(
  eventId: string | number | null,
  items: unknown,
): number | null {
  const targetEventId = normalizeSelectNumber(eventId)
  if (!targetEventId || !Array.isArray(items)) {
    return null
  }

  const matched = items.find((item): item is SekaiEventCardBonusLimit =>
    isRecord(item)
    && normalizePositiveNumber(item.eventId) === targetEventId
    && normalizePositiveNumber(item.memberCountLimit) != null,
  )
  return normalizePositiveNumber(matched?.memberCountLimit)
}

export function resolveEventSkillScoreUpLimit(
  eventId: string | number | null,
  items: unknown,
): number | null {
  const targetEventId = normalizeSelectNumber(eventId)
  // Keep the legacy WL2 finale cap aligned with the recommendation engine.
  if (targetEventId === 180) {
    return 140
  }
  if (!targetEventId || !Array.isArray(items)) {
    return null
  }

  const matched = items.find((item): item is SekaiEventSkillScoreUpLimit =>
    isRecord(item)
    && normalizePositiveNumber(item.eventId) === targetEventId
    && normalizePositiveNumber(item.scoreUpRateLimit) != null,
  )
  const scoreUpRateLimit = normalizePositiveNumber(matched?.scoreUpRateLimit)
  return scoreUpRateLimit
}

function resolveCharacterName(item: SekaiGameCharacter, id: number): string {
  const localized = `${normalizeText(item.firstName) ?? ""}${normalizeText(item.givenName) ?? ""}`
  if (localized) {
    return localized
  }

  const english = [normalizeText(item.givenNameEnglish), normalizeText(item.firstNameEnglish)]
    .filter((part): part is string => Boolean(part))
    .join(" ")
  return english || `#${id}`
}

function resolveMysekaiGateName(item: Record<string, unknown>, id: number): string {
  return normalizeText(item.name)
    ?? normalizeText(item.mysekaiGateName)
    ?? normalizeText(item.displayName)
    ?? normalizeText(item.assetbundleName)
    ?? `#${id}`
}

function buildCharacterMaxRankMap(items: unknown): Map<number, number> {
  const map = new Map<number, number>()
  if (!Array.isArray(items)) {
    return map
  }

  for (const item of items) {
    if (!isRecord(item)) {
      continue
    }

    const characterId = normalizePositiveNumber(item.characterId) ?? normalizePositiveNumber(item.gameCharacterId)
    const rank = normalizePositiveNumber(item.characterRank) ?? normalizePositiveNumber(item.rank)
    if (characterId && rank) {
      map.set(characterId, Math.max(map.get(characterId) ?? 0, rank))
    }
  }

  return map
}

function buildMysekaiGateMaxLevelMap(items: unknown): Map<number, number> {
  const map = new Map<number, number>()
  if (!Array.isArray(items)) {
    return map
  }

  for (const item of items) {
    if (!isRecord(item)) {
      continue
    }

    const gateId = normalizePositiveNumber(item.mysekaiGateId)
    const level = normalizePositiveNumber(item.mysekaiGateLevel) ?? normalizePositiveNumber(item.level)
    if (gateId && level) {
      map.set(gateId, Math.max(map.get(gateId) ?? 0, level))
    }
  }

  return map
}

function normalizeText(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null
}

function normalizeSelectNumber(value: string | number | null): number | null {
  const raw = typeof value === "string" ? Number(value) : value
  return normalizePositiveNumber(raw)
}

function normalizeWorldBloomTurn(value: string | number | null): 1 | 2 | 3 | null {
  const turn = normalizeSelectNumber(value)
  return turn === 1 || turn === 2 || turn === 3 ? turn : null
}

function normalizePositiveNumber(value: unknown): number | null {
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) {
    return null
  }

  return value
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

function resolveWorldBloomTurnFromEventId(eventId: number | null): 1 | 2 | 3 | null {
  if (eventId == null) {
    return null
  }
  if (eventId > 1000) {
    const turn = Math.floor(eventId / 100_000) % 10 + 1
    return normalizeWorldBloomTurn(turn)
  }
  if (eventId <= 140) {
    return 1
  }
  if (eventId <= 180) {
    return 2
  }

  return 3
}

function isWorldBloomEvent(eventId: number, events: readonly WorldBloomEvent[]): boolean {
  return events.some((event) =>
    event.id === eventId
    && event.eventType === "world_bloom",
  )
}

function resolveWorldBloomGameCharacterChapters(
  eventId: number,
  events: readonly WorldBloomEvent[],
  worldBlooms: readonly SekaiWorldBloom[],
): SekaiWorldBloom[] {
  if (!isWorldBloomEvent(eventId, events)) {
    return []
  }

  return worldBlooms
    .filter((item) =>
      item.eventId === eventId
      && item.worldBloomChapterType === "game_character"
      && normalizePositiveNumber(item.gameCharacterId),
    )
    .sort((a, b) => (normalizePositiveNumber(a.chapterNo) ?? 0) - (normalizePositiveNumber(b.chapterNo) ?? 0))
}

function isEventActive(eventId: number, events: readonly WorldBloomEvent[], now: number): boolean {
  const event = events.find((item) => item.id === eventId)
  if (!event?.startAt || event.startAt > now) {
    return false
  }

  const endAt = event.aggregateAt ?? event.closedAt
  return endAt == null || now < endAt
}

function isWorldBloomChapterActive(chapter: SekaiWorldBloom, now: number): boolean {
  const startAt = normalizePositiveNumber(chapter.chapterStartAt)
  if (!startAt || startAt > now) {
    return false
  }

  const endAt = normalizePositiveNumber(chapter.aggregateAt) ?? normalizePositiveNumber(chapter.chapterEndAt)
  return endAt == null || now < endAt
}
