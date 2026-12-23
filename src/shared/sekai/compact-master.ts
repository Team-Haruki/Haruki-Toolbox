import { isRecord } from "@/lib/record-utils"
import type { SekaiRegion } from "@/types"
import type { SekaiMasterVersionInfo } from "./types"
import { manifestListsSekaiMasterFile, normalizeSekaiMasterFileName } from "./data-sources"

/**
 * The registry's smaller variants of the biggest tables. With a `field`, only
 * that field of each row is in columns; without one the whole table is.
 */
const COMPACT_EXPORTS = new Map<string, { file: string; field?: string }>([
  ["cards", { file: "compactCards", field: "cardParameters" }],
  ["gachas", { file: "compactGachas", field: "gachaDetails" }],
  ["costume3ds", { file: "compactCostume3ds" }],
])

/** On the other servers a `compact…` name belongs to the game, which may mean another format by it. */
const COMPACT_EXPORT_REGIONS: ReadonlySet<SekaiRegion> = new Set<SekaiRegion>(["jp", "en"])

/** Keep logical cache names and consumer shapes unchanged across download variants. */
export async function loadSekaiMasterDownload(
  region: SekaiRegion,
  name: string,
  versionInfo: SekaiMasterVersionInfo,
  download: {
    original: (name: string) => Promise<unknown>
    /** Throws for every answer that is not the file: an empty stand-in would be stored as the table. */
    compact: (name: string) => Promise<unknown>
  },
): Promise<unknown> {
  const fileName = normalizeSekaiMasterFileName(name)
  const compact = COMPACT_EXPORT_REGIONS.has(region) ? COMPACT_EXPORTS.get(fileName) : undefined
  if (compact && manifestListsSekaiMasterFile(versionInfo, compact.file) === true) {
    try {
      const data = await download.compact(compact.file)
      return compact.field === undefined ? restoreCompactTable(data) : restoreCompactCatalog(data, compact.field)
    } catch {
      // A stale edge or a malformed export must not poison the logical cache.
      // The original blob from the same manifest is the compatibility fallback.
    }
  }
  return download.original(fileName)
}

type Row = Record<string, unknown>

function setCell(row: Row, key: string, value: unknown) {
  if (key === "__proto__") {
    // An own property even for a future field of this name.
    Object.defineProperty(row, key, { value, enumerable: true, writable: true, configurable: true })
  } else {
    // Defining each of a million cells takes longer than reading the original table.
    row[key] = value
  }
}

/** A column of differences: its first cell is the value, each later one is added to the value before it. */
function sumDifferences(cells: unknown): unknown {
  if (!Array.isArray(cells)) {
    return cells
  }
  let value = 0
  return cells.map((difference: unknown) => {
    value += typeof difference === "number" ? difference : Number.NaN
    if (!Number.isSafeInteger(difference) || !Number.isSafeInteger(value)) {
      throw new Error("Invalid compact master difference")
    }
    return value
  })
}

/** `optional`: a null cell says that the row has no such field. */
function fillColumn(rows: Row[], key: string, cells: unknown, dictionary: unknown, optional: boolean) {
  if (!Array.isArray(cells) || cells.length !== rows.length) {
    throw new Error("Mismatched compact master column lengths")
  }
  if (dictionary !== undefined && !Array.isArray(dictionary)) {
    throw new Error("Invalid compact master enum column")
  }
  for (let index = 0; index < rows.length; index += 1) {
    const cell: unknown = cells[index]
    const row = rows[index]!
    if (cell === null) {
      if (!optional) setCell(row, key, null)
    } else if (dictionary === undefined) {
      setCell(row, key, cell)
    } else if (typeof cell === "number" && Number.isInteger(cell) && cell >= 0 && cell < dictionary.length) {
      setCell(row, key, dictionary[cell])
    } else {
      throw new Error("Invalid compact master enum index")
    }
  }
}

/** What a table in columns says about them; no column has such a name. */
const COLUMN_NOTES: ReadonlySet<string> = new Set(["__ENUM__", "__OPTIONAL__", "__DELTA__"])

/**
 * Nuverse columns + optional __ENUM__ dictionaries, decoded without
 * truncation. __OPTIONAL__ names the columns that some rows do not have,
 * __DELTA__ the columns of integers written as differences: every row has a
 * value there, so such a column is neither optional nor in a dictionary.
 */
function restoreColumns(value: Record<string, unknown>): Row[] {
  const { __ENUM__: enums = {}, __OPTIONAL__: optional = {}, __DELTA__: differences = {} } = value
  if (!isRecord(enums)) {
    throw new Error("Invalid compact master enum dictionary")
  }
  if (!isRecord(optional)) {
    throw new Error("Invalid compact master optional columns")
  }
  if (!isRecord(differences)
    || Object.keys(differences).some((key) => !Object.hasOwn(value, key) || Object.hasOwn(enums, key) || Object.hasOwn(optional, key))) {
    throw new Error("Invalid compact master difference columns")
  }
  const columns = Object.entries(value).filter(([key]) => !COLUMN_NOTES.has(key))
  const first = columns[0]?.[1]
  if (!Array.isArray(first)) {
    throw new Error("Invalid compact master columns")
  }
  const rows: Row[] = Array.from({ length: first.length }, () => ({}))
  for (const [key, cells] of columns) {
    const values = Object.hasOwn(differences, key) ? sumDifferences(cells) : cells
    fillColumn(rows, key, values, Object.hasOwn(enums, key) ? enums[key] : undefined, Object.hasOwn(optional, key))
  }
  return rows
}

/** A table that is in columns as a whole. */
export function restoreCompactTable(data: unknown): unknown[] {
  if (!isRecord(data) || !Object.hasOwn(data, "__ENUM__")) {
    throw new Error("Invalid compact master table")
  }
  return restoreColumns(data)
}

/** A list whose rows keep one field in columns. */
export function restoreCompactCatalog(data: unknown, field: string): unknown[] {
  if (!Array.isArray(data)) {
    throw new Error("Invalid compact master catalog")
  }
  return data.map((row: unknown) => {
    if (!isRecord(row)) {
      throw new Error("Invalid compact master row")
    }
    const value = row[field]
    return isRecord(value) && Object.hasOwn(value, "__ENUM__")
      ? { ...row, [field]: restoreColumns(value) }
      : row
  })
}
