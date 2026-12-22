import type { CatalogGachaDetail, CatalogGachaRarityRate } from "@/shared/sekai/indexes/gacha-catalog"

/** The lottery every gacha carries; other lottery types are wish/rate-choice extras. */
export const GACHA_NORMAL_LOTTERY = "normal"

/** Display order weight: higher first. Birthday sits between 2★ and 3★. */
export function resolveGachaRarityOrder(rarity: string): number {
  if (rarity === "rarity_birthday") {
    return 2.5
  }
  const match = rarity.match(/\d+/)
  return match ? Number(match[0]) : 0
}

/** Highest rarity first. */
export function sortGachaRarities(rarities: Iterable<string>): string[] {
  return [...new Set(rarities)].sort((a, b) => resolveGachaRarityOrder(b) - resolveGachaRarityOrder(a))
}

/** `normal` first, then the other lottery types in first-seen order. */
export function collectGachaLotteryTypes(rates: readonly CatalogGachaRarityRate[]): string[] {
  const types: string[] = []
  for (const row of rates) {
    if (!types.includes(row.lotteryType)) {
      types.push(row.lotteryType)
    }
  }
  return types.sort((a, b) => Number(b === GACHA_NORMAL_LOTTERY) - Number(a === GACHA_NORMAL_LOTTERY))
}

export type GachaRateTableRow = {
  rarity: string
  /** Distinct cards of this rarity in the pool. */
  cardCount: number
  /** lotteryType → rate fraction (0..1); null when the lottery has no row for the rarity. */
  rates: Record<string, number | null>
  /** Fraction per card for the normal lottery when every card weighs the same; null otherwise. */
  perCard: number | null
}

export type GachaRateTable = {
  lotteryTypes: string[]
  rows: GachaRateTableRow[]
}

/**
 * One column per lottery type actually present on the record and one row
 * per rarity present in either the rates or the pool. Nothing is synthesized:
 * the 10th-pull guarantee is a behavior rule, not a rate column.
 */
export function buildGachaRateTable(
  rates: readonly CatalogGachaRarityRate[],
  details: readonly CatalogGachaDetail[],
  cardRarityByCardId: ReadonlyMap<number, string>,
): GachaRateTable {
  const lotteryTypes = collectGachaLotteryTypes(rates)

  const cardsByRarity = new Map<string, Map<number, number>>()
  for (const detail of details) {
    const rarity = cardRarityByCardId.get(detail.cardId)?.toLowerCase()
    if (!rarity) {
      continue
    }
    let cards = cardsByRarity.get(rarity)
    if (!cards) {
      cards = new Map()
      cardsByRarity.set(rarity, cards)
    }
    cards.set(detail.cardId, (cards.get(detail.cardId) ?? 0) + detail.weight)
  }

  const rateByKey = new Map<string, number>()
  for (const row of rates) {
    const key = `${row.lotteryType}|${row.cardRarityType}`
    rateByKey.set(key, (rateByKey.get(key) ?? 0) + row.rate / 100)
  }

  const rarities = sortGachaRarities([
    ...rates.map((row) => row.cardRarityType),
    ...cardsByRarity.keys(),
  ])

  const rows = rarities.map((rarity): GachaRateTableRow => {
    const cards = cardsByRarity.get(rarity)
    const cardCount = cards?.size ?? 0
    const rateRecord: Record<string, number | null> = {}
    for (const lotteryType of lotteryTypes) {
      rateRecord[lotteryType] = rateByKey.get(`${lotteryType}|${rarity}`) ?? null
    }
    const normalRate = rateRecord[GACHA_NORMAL_LOTTERY] ?? null
    let perCard: number | null = null
    if (normalRate != null && cards && cardCount > 0) {
      const weights = [...cards.values()]
      const uniform = weights.every((weight) => weight === weights[0])
      perCard = uniform ? normalRate / cardCount : null
    }
    return { rarity, cardCount, rates: rateRecord, perCard }
  })

  return { lotteryTypes, rows }
}

export type GachaRateSegment = {
  rarity: string
  fraction: number
}

/** Rarity shares of the normal lottery for the stacked 100 % bar, highest rarity first. */
export function buildGachaRateSegments(rates: readonly CatalogGachaRarityRate[]): GachaRateSegment[] {
  const byRarity = new Map<string, number>()
  for (const row of rates) {
    if (row.lotteryType !== GACHA_NORMAL_LOTTERY || row.rate <= 0) {
      continue
    }
    byRarity.set(row.cardRarityType, (byRarity.get(row.cardRarityType) ?? 0) + row.rate / 100)
  }
  const total = [...byRarity.values()].reduce((sum, value) => sum + value, 0)
  if (total <= 0) {
    return []
  }
  return sortGachaRarities(byRarity.keys()).map((rarity) => ({
    rarity,
    fraction: (byRarity.get(rarity) ?? 0) / total,
  }))
}

/** Tailwind classes per rarity for bars, legends and tallies. */
export function resolveGachaRarityToneClass(rarity: string): string {
  switch (rarity) {
    case "rarity_4":
      return "bg-amber-400 dark:bg-amber-300"
    case "rarity_birthday":
      return "bg-rose-400 dark:bg-rose-300"
    case "rarity_3":
      return "bg-violet-400 dark:bg-violet-300"
    case "rarity_2":
      return "bg-sky-400 dark:bg-sky-300"
    case "rarity_1":
      return "bg-slate-300 dark:bg-slate-500"
    default:
      return "bg-muted-foreground/40"
  }
}

export function formatGachaPercent(fraction: number | null | undefined, digits = 2): string {
  if (fraction == null || !Number.isFinite(fraction)) {
    return "—"
  }
  const value = fraction * 100
  const rounded = Number(value.toFixed(digits))
  return `${rounded}%`
}
