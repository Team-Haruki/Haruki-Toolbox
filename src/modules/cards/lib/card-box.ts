import type { CatalogMasterCard, SekaiCardThumbnailView } from "@/shared/sekai/catalog"
import {
  normalizeCatalogNumber,
  normalizeCatalogRecords,
  normalizeCatalogString,
} from "@/shared/sekai/catalog"
import { isCardUnreleased } from "./card-filter"
import { SEKAI_CARD_ATTRS } from "@/shared/sekai/rules/attributes"
import { CARD_RARITY_TYPES, isCardRarityType, type CardRarityType } from "@/shared/sekai/rules/rarity"
import { compareUnits, isSekaiUnit, type SekaiUnit } from "@/shared/sekai/rules/units"

/** Normalized entry from the user's suite `userCards` record. */
export type UserCardRecord = {
  cardId: number
  level: number
  masterRank: number
  skillLevel: number
  specialTrainingStatus: string
  defaultImage: string
}

export const CARD_OWNERSHIP_FILTERS = ["all", "owned", "missing"] as const

export type CardOwnershipFilter = (typeof CARD_OWNERSHIP_FILTERS)[number]

export const CARD_BOX_GROUP_MODES = ["character", "attr", "all"] as const

export type CardBoxGroupMode = (typeof CARD_BOX_GROUP_MODES)[number]

/** `id` ascends; the others put the strongest / most levelled cards first. */
export const CARD_BOX_SORTS = ["id", "rarity", "level", "masterRank"] as const

export type CardBoxSort = (typeof CARD_BOX_SORTS)[number]

export function isCardBoxSort(value: string): value is CardBoxSort {
  return (CARD_BOX_SORTS as readonly string[]).includes(value)
}

export function isCardBoxGroupMode(value: string): value is CardBoxGroupMode {
  return (CARD_BOX_GROUP_MODES as readonly string[]).includes(value)
}

/** Every filter on the card box page; all of them apply in every grouping mode. */
export type CardBoxFilters = {
  characterIds: number[]
  units: SekaiUnit[]
  attrs: string[]
  rarities: CardRarityType[]
  ownership: CardOwnershipFilter
}

export function createCardBoxFilters(): CardBoxFilters {
  return { characterIds: [], units: [], attrs: [], rarities: [], ownership: "all" }
}

export function countActiveCardBoxFilters(filters: CardBoxFilters): number {
  return [
    filters.characterIds.length > 0,
    filters.units.length > 0,
    filters.attrs.length > 0,
    filters.rarities.length > 0,
    filters.ownership !== "all",
  ].filter(Boolean).length
}

/** One tile on the page: the master card, its thumbnail, and the player's copy if owned. */
export type CardBoxCardView = {
  card: CatalogMasterCard
  thumbnail: SekaiCardThumbnailView
  record: UserCardRecord | null
  trained: boolean
}

export type CardBoxGroup<K> = {
  key: K
  cards: CatalogMasterCard[]
  owned: number
  total: number
}

export type RarityBucket = {
  owned: number
  total: number
}

export type CharacterDistributionRow = {
  characterId: number
  owned: number
  total: number
  percent: number
  rarityBuckets: Record<CardRarityType, RarityBucket>
}

export type AttrDistributionRow = {
  attr: string
  owned: number
  total: number
  percent: number
}

export type CollectionSummary = {
  owned: number
  total: number
  percent: number
}

/** Tolerantly parses the raw suite `userCards` value into typed records. */
export function normalizeUserCards(raw: unknown): UserCardRecord[] {
  const records: UserCardRecord[] = []
  for (const record of normalizeCatalogRecords(raw)) {
    const cardId = normalizeCatalogNumber(record.cardId)
    if (!cardId) {
      continue
    }

    records.push({
      cardId,
      level: normalizeCatalogNumber(record.level) ?? 0,
      masterRank: normalizeCatalogNumber(record.masterRank) ?? 0,
      skillLevel: normalizeCatalogNumber(record.skillLevel) ?? 0,
      specialTrainingStatus: normalizeCatalogString(record.specialTrainingStatus),
      defaultImage: normalizeCatalogString(record.defaultImage),
    })
  }

  return records
}

export function buildOwnedCardMap(userCards: readonly UserCardRecord[]): Map<number, UserCardRecord> {
  const map = new Map<number, UserCardRecord>()
  for (const record of userCards) {
    map.set(record.cardId, record)
  }

  return map
}

export function isCardTrained(record: Pick<UserCardRecord, "specialTrainingStatus">): boolean {
  return record.specialTrainingStatus === "done"
}

/** Keeps only cards already released on the server (releaseAt <= now, or unknown). */
export function filterReleasedCards(
  cards: readonly CatalogMasterCard[],
  now = Date.now(),
): CatalogMasterCard[] {
  return cards.filter((card) => !isCardUnreleased(card.releaseAt, now))
}

export function applyOwnershipFilter(
  cards: readonly CatalogMasterCard[],
  ownedMap: ReadonlyMap<number, UserCardRecord>,
  filter: CardOwnershipFilter,
): CatalogMasterCard[] {
  if (filter === "owned") {
    return cards.filter((card) => ownedMap.has(card.id))
  }

  if (filter === "missing") {
    return cards.filter((card) => !ownedMap.has(card.id))
  }

  return [...cards]
}

/**
 * Groups cards into per-character sections (characterId ascending, input order
 * preserved inside each group). Cards without a character land under key 0.
 */
export function groupCardsByCharacter(
  cards: readonly CatalogMasterCard[],
  ownedMap: ReadonlyMap<number, UserCardRecord>,
): CardBoxGroup<number>[] {
  const groups = new Map<number, CardBoxGroup<number>>()
  for (const card of cards) {
    const key = card.characterId ?? 0
    let group = groups.get(key)
    if (!group) {
      group = { key, cards: [], owned: 0, total: 0 }
      groups.set(key, group)
    }

    group.cards.push(card)
    group.total += 1
    if (ownedMap.has(card.id)) {
      group.owned += 1
    }
  }

  return [...groups.values()].sort((a, b) => a.key - b.key)
}

/**
 * The part of a group shown at once when groups page their own cards: `page`
 * brought into range, how many pages there are, and the slice of the group's
 * cards on that page. Without a `size` the whole group is one page.
 */
export function resolveGroupPage(
  count: number,
  size: number | null,
  page: number,
): { page: number; totalPages: number; start: number; end: number } {
  if (size == null || !(size > 0) || count <= size) {
    return { page: 1, totalPages: 1, start: 0, end: count }
  }
  const totalPages = Math.ceil(count / size)
  const current = Math.min(totalPages, Math.max(1, Number.isFinite(page) ? Math.floor(page) : 1))
  const start = (current - 1) * size
  return { page: current, totalPages, start, end: Math.min(count, start + size) }
}

/** Groups cards into per-attribute sections following the canonical attr order. */
export function groupCardsByAttr(
  cards: readonly CatalogMasterCard[],
  ownedMap: ReadonlyMap<number, UserCardRecord>,
): CardBoxGroup<string>[] {
  const groups = new Map<string, CardBoxGroup<string>>()
  for (const card of cards) {
    const key = card.attr || "unknown"
    let group = groups.get(key)
    if (!group) {
      group = { key, cards: [], owned: 0, total: 0 }
      groups.set(key, group)
    }

    group.cards.push(card)
    group.total += 1
    if (ownedMap.has(card.id)) {
      group.owned += 1
    }
  }

  const order = new Map<string, number>(SEKAI_CARD_ATTRS.map((attr, index) => [attr, index]))
  return [...groups.values()].sort(
    (a, b) => (order.get(a.key) ?? SEKAI_CARD_ATTRS.length) - (order.get(b.key) ?? SEKAI_CARD_ATTRS.length),
  )
}

function createRarityBuckets(): Record<CardRarityType, RarityBucket> {
  const buckets = {} as Record<CardRarityType, RarityBucket>
  for (const rarity of CARD_RARITY_TYPES) {
    buckets[rarity] = { owned: 0, total: 0 }
  }

  return buckets
}

/**
 * Port of the bot's card box distribution: per-character owned/total with
 * per-rarity buckets. Owned cardIds missing from masterdata are ignored.
 */
export function buildCharacterDistribution(
  cards: readonly CatalogMasterCard[],
  ownedMap: ReadonlyMap<number, UserCardRecord>,
): CharacterDistributionRow[] {
  const rows = new Map<number, CharacterDistributionRow>()
  for (const card of cards) {
    const key = card.characterId ?? 0
    let row = rows.get(key)
    if (!row) {
      row = { characterId: key, owned: 0, total: 0, percent: 0, rarityBuckets: createRarityBuckets() }
      rows.set(key, row)
    }

    const owned = ownedMap.has(card.id)
    row.total += 1
    if (owned) {
      row.owned += 1
    }

    if (isCardRarityType(card.cardRarityType)) {
      const bucket = row.rarityBuckets[card.cardRarityType]
      bucket.total += 1
      if (owned) {
        bucket.owned += 1
      }
    }
  }

  const sorted = [...rows.values()].sort((a, b) => a.characterId - b.characterId)
  for (const row of sorted) {
    row.percent = computeCollectionPercent(row.owned, row.total)
  }

  return sorted
}

/** Per-attribute owned/total rows following the canonical attr order. */
export function buildAttrDistribution(
  cards: readonly CatalogMasterCard[],
  ownedMap: ReadonlyMap<number, UserCardRecord>,
): AttrDistributionRow[] {
  const rows = new Map<string, AttrDistributionRow>()
  for (const card of cards) {
    const key = card.attr || "unknown"
    let row = rows.get(key)
    if (!row) {
      row = { attr: key, owned: 0, total: 0, percent: 0 }
      rows.set(key, row)
    }

    row.total += 1
    if (ownedMap.has(card.id)) {
      row.owned += 1
    }
  }

  const order = new Map<string, number>(SEKAI_CARD_ATTRS.map((attr, index) => [attr, index]))
  const sorted = [...rows.values()].sort(
    (a, b) => (order.get(a.attr) ?? SEKAI_CARD_ATTRS.length) - (order.get(b.attr) ?? SEKAI_CARD_ATTRS.length),
  )
  for (const row of sorted) {
    row.percent = computeCollectionPercent(row.owned, row.total)
  }

  return sorted
}

export type UnitDistributionRow = {
  /** Raw name for a unit this build does not know. */
  unit: string
  owned: number
  total: number
  percent: number
}

/**
 * Per-unit owned/total rows following the canonical unit order, units this
 * build does not know last. Cards whose character is unknown (or has no
 * unit) are skipped.
 */
export function buildUnitDistribution(
  cards: readonly CatalogMasterCard[],
  ownedMap: ReadonlyMap<number, UserCardRecord>,
  unitOf: (characterId: number) => string | null,
): UnitDistributionRow[] {
  const rows = new Map<string, UnitDistributionRow>()
  for (const card of cards) {
    const unit = card.characterId != null ? unitOf(card.characterId) : null
    if (unit == null) {
      continue
    }

    let row = rows.get(unit)
    if (!row) {
      row = { unit, owned: 0, total: 0, percent: 0 }
      rows.set(unit, row)
    }

    row.total += 1
    if (ownedMap.has(card.id)) {
      row.owned += 1
    }
  }

  const sorted = [...rows.values()].sort((a, b) => compareUnits(a.unit, b.unit))
  for (const row of sorted) {
    row.percent = computeCollectionPercent(row.owned, row.total)
  }

  return sorted
}

export type RarityDistributionRow = {
  /** Raw name for a rarity this build does not know. */
  rarity: string
  owned: number
  total: number
  percent: number
}

/**
 * Per-rarity owned/total rows following the canonical rarity order, rarities
 * this build does not know last; empty rarities are omitted.
 */
export function buildRarityDistribution(
  cards: readonly CatalogMasterCard[],
  ownedMap: ReadonlyMap<number, UserCardRecord>,
): RarityDistributionRow[] {
  const rows = new Map<string, RarityDistributionRow>()
  for (const card of cards) {
    if (!card.cardRarityType) {
      continue
    }

    let row = rows.get(card.cardRarityType)
    if (!row) {
      row = { rarity: card.cardRarityType, owned: 0, total: 0, percent: 0 }
      rows.set(card.cardRarityType, row)
    }

    row.total += 1
    if (ownedMap.has(card.id)) {
      row.owned += 1
    }
  }

  const order = new Map<string, number>(CARD_RARITY_TYPES.map((rarity, index) => [rarity, index]))
  const sorted = [...rows.values()].sort(
    (a, b) => (order.get(a.rarity) ?? CARD_RARITY_TYPES.length) - (order.get(b.rarity) ?? CARD_RARITY_TYPES.length),
  )
  for (const row of sorted) {
    row.percent = computeCollectionPercent(row.owned, row.total)
  }

  return sorted
}

/** Restricts to the given characters; an empty selection keeps every card. */
export function filterCardsByCharacter(
  cards: readonly CatalogMasterCard[],
  characterIds: readonly number[],
): CatalogMasterCard[] {
  if (characterIds.length === 0) {
    return [...cards]
  }

  return cards.filter((card) => card.characterId != null && characterIds.includes(card.characterId))
}

/** Restricts to the given attributes; an empty selection keeps every card. */
export function filterCardsByAttr(
  cards: readonly CatalogMasterCard[],
  attrs: readonly string[],
): CatalogMasterCard[] {
  if (attrs.length === 0) {
    return [...cards]
  }

  return cards.filter((card) => attrs.includes(card.attr))
}

/** Restricts to the given units by the card's character; an empty selection keeps every card. */
export function filterCardsByUnit(
  cards: readonly CatalogMasterCard[],
  units: readonly SekaiUnit[],
  unitOf: (characterId: number) => string | null,
): CatalogMasterCard[] {
  if (units.length === 0) {
    return [...cards]
  }

  return cards.filter((card) => {
    const unit = card.characterId != null ? unitOf(card.characterId) : null
    return isSekaiUnit(unit) && units.includes(unit)
  })
}

/**
 * Applies every page filter. Ownership comes last so the distribution rows a
 * caller derives from the intermediate lists still count both owned and
 * missing cards.
 */
export function applyCardBoxFilters(
  cards: readonly CatalogMasterCard[],
  ownedMap: ReadonlyMap<number, UserCardRecord>,
  filters: CardBoxFilters,
  unitOf: (characterId: number) => string | null,
): { scoped: CatalogMasterCard[]; visible: CatalogMasterCard[] } {
  const scoped = filterCardsByRarity(
    filterCardsByAttr(
      filterCardsByUnit(
        filterCardsByCharacter(cards, filters.characterIds),
        filters.units,
        unitOf,
      ),
      filters.attrs,
    ),
    filters.rarities,
  )
  return { scoped, visible: applyOwnershipFilter(scoped, ownedMap, filters.ownership) }
}

const RARITY_RANK: Record<CardRarityType, number> = {
  rarity_1: 1,
  rarity_2: 2,
  rarity_3: 3,
  rarity_birthday: 3.5,
  rarity_4: 4,
}

/**
 * Sorted copy. `id` is the catalog order; the other keys put the player's
 * strongest copies first and fall back to id, with unowned cards after owned
 * ones for the level / master rank sorts.
 */
export function sortCardBoxCards(
  cards: readonly CatalogMasterCard[],
  ownedMap: ReadonlyMap<number, UserCardRecord>,
  sort: CardBoxSort,
): CatalogMasterCard[] {
  const sorted = [...cards]
  if (sort === "id") {
    return sorted.sort((a, b) => a.id - b.id)
  }

  if (sort === "rarity") {
    return sorted.sort((a, b) =>
      (RARITY_RANK[b.cardRarityType as CardRarityType] ?? 0) - (RARITY_RANK[a.cardRarityType as CardRarityType] ?? 0)
      || a.id - b.id)
  }

  const value = sort === "level"
    ? (card: CatalogMasterCard) => ownedMap.get(card.id)?.level ?? -1
    : (card: CatalogMasterCard) => ownedMap.get(card.id)?.masterRank ?? -1
  return sorted.sort((a, b) => value(b) - value(a) || a.id - b.id)
}

/** Restricts to the given rarities; an empty selection keeps every card. */
export function filterCardsByRarity(
  cards: readonly CatalogMasterCard[],
  rarities: readonly CardRarityType[],
): CatalogMasterCard[] {
  if (rarities.length === 0) {
    return [...cards]
  }

  return cards.filter((card) => (rarities as readonly string[]).includes(card.cardRarityType))
}

export function summarizeCollection(
  cards: readonly CatalogMasterCard[],
  ownedMap: ReadonlyMap<number, UserCardRecord>,
): CollectionSummary {
  let owned = 0
  for (const card of cards) {
    if (ownedMap.has(card.id)) {
      owned += 1
    }
  }

  return { owned, total: cards.length, percent: computeCollectionPercent(owned, cards.length) }
}

/** Percentage with one decimal place; 0 when there is nothing to collect. */
export function computeCollectionPercent(owned: number, total: number): number {
  if (total <= 0) {
    return 0
  }

  return Math.round((owned / total) * 1000) / 10
}
