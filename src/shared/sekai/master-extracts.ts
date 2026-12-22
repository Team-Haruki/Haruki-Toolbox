/**
 * `cards` and `gachas` are tens of megabytes on jp, and nearly all of it is
 * what only the deck engine or a single gacha's page reads. Reading them on
 * the main thread froze every page that lists cards or gachas, so what pages
 * do read is stored next to the table when it is written:
 *
 * - `cards__slim`: no costs, and the per-level power as one list per
 *   parameter, the shape the Nuverse dumps have;
 * - `gachas__slim`: no pool weights and no information text;
 * - `gachas__rows-N`: a few gachas each, complete but for the pool rows' own ids.
 *
 * An extract is never listed as a file of the region. Its name stands for its
 * shape: change the name with it, or readers get the former shape.
 */
const SEPARATOR = "__"
const GACHAS_PER_RECORD = 25

type Row = Record<string, unknown>

export type MasterExtract = {
  /** The table it is made from. */
  file: string
  name: string
}

export const CARDS_SLIM: MasterExtract = { file: "cards", name: "cards__slim" }
export const GACHAS_SLIM: MasterExtract = { file: "gachas", name: "gachas__slim" }

/** The extract with the row of one gacha. */
export function gachaRowsExtract(gachaId: number): MasterExtract {
  return { file: "gachas", name: `gachas__rows-${Math.floor(gachaId / GACHAS_PER_RECORD)}` }
}

/** What the names of a table's extracts start with. */
export function extractNamePrefix(file: string): string {
  return `${file}${SEPARATOR}`
}

export function isExtractName(name: string): boolean {
  return name.includes(SEPARATOR)
}

function isRow(value: unknown): value is Row {
  return value !== null && typeof value === "object" && !Array.isArray(value)
}

function omit(row: Row, fields: ReadonlySet<string>): Row {
  return Object.fromEntries(Object.entries(row).filter(([field]) => !fields.has(field)))
}

/** `[{ cardLevel, cardParameterType, power }]` as `{ param1: [power of level 1, …], … }`. */
function collectPowerLists(parameters: unknown): unknown {
  if (!Array.isArray(parameters)) {
    return parameters
  }
  const lists: Record<string, unknown[]> = {}
  for (const entry of parameters) {
    if (isRow(entry) && typeof entry.cardParameterType === "string" && Number.isInteger(entry.cardLevel) && Number(entry.cardLevel) > 0) {
      const list = lists[entry.cardParameterType] ??= []
      list[Number(entry.cardLevel) - 1] = entry.power
    }
  }
  return lists
}

const CARD_COST_FIELDS = new Set(["specialTrainingCosts", "masterLessonAchieveResources"])

function slimCard(card: unknown): unknown {
  return isRow(card)
    ? { ...omit(card, CARD_COST_FIELDS), cardParameters: collectPowerLists(card.cardParameters) }
    : card
}

/** A pool of a thousand cards is most of a gacha: `{ cardId, weight }`, and `isWish` where it is set. */
function slimGachaPool(details: unknown): unknown {
  return Array.isArray(details)
    ? details.map((entry: unknown) => isRow(entry)
        ? { cardId: entry.cardId, weight: entry.weight, ...(entry.isWish === true && { isWish: true }) }
        : entry)
    : details
}

const GACHA_DETAIL_FIELDS = new Set(["gachaDetails", "gachaInformation"])

function extractGachas(gachas: readonly unknown[]): Record<string, unknown> {
  const extracts: Record<string, unknown[]> = {
    [GACHAS_SLIM.name]: gachas.map((gacha) => isRow(gacha) ? omit(gacha, GACHA_DETAIL_FIELDS) : gacha),
  }
  for (const gacha of gachas) {
    if (isRow(gacha) && typeof gacha.id === "number") {
      const rows = extracts[gachaRowsExtract(gacha.id).name] ??= []
      rows.push({ ...gacha, gachaDetails: slimGachaPool(gacha.gachaDetails) })
    }
  }
  return extracts
}

/** Every extract of a table, by name; none for a table that has none. */
export function buildMasterExtracts(file: string, data: unknown): Record<string, unknown> {
  if (!Array.isArray(data)) {
    return {}
  }
  switch (file) {
    case "cards":
      return { [CARDS_SLIM.name]: data.map(slimCard) }
    case "gachas":
      return extractGachas(data)
    default:
      return {}
  }
}
