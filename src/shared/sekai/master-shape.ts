/**
 * Checks on the shape of master data. A file in a shape this build cannot
 * read has to fail like a failed download (error with a retry, nothing
 * stored); read leniently it would become an empty catalogue that stays for
 * the whole master version.
 */

/** Master data arrived, but not in the shape this build reads. */
export class MasterShapeError extends Error {
  override name = "MasterShapeError"
}

/** Every master file is a list, and so are the music metas. */
export function requireMasterRows(fileName: string, data: unknown): unknown[] {
  if (!Array.isArray(data)) {
    throw new MasterShapeError(`${fileName} is not a list`)
  }
  return data
}

/** Below this share of readable rows the format has changed; a few odd rows are only skipped. */
const MIN_READABLE_SHARE = 0.1

/** For an index builder: `readCount` of the file's rows made it into the index. */
export function requireReadableRows(fileName: string, rows: unknown, readCount: number): void {
  const rowCount = rows == null ? 0 : requireMasterRows(fileName, rows).length
  if (readCount < rowCount * MIN_READABLE_SHARE) {
    throw new MasterShapeError(`${fileName}: only ${readCount} of ${rowCount} rows are readable`)
  }
}

/** A handful of rows (one song, one card) says nothing about a field. */
const MIN_ROWS_TO_JUDGE_A_FIELD = 50

/**
 * Names the fields that no row has a value for. The rows themselves are fine
 * then and the pages work, but a filter or a label has quietly gone: the game
 * moved the field elsewhere (as it did with the song categories).
 */
export function findUncoveredFields<T>(rows: readonly T[], hasField: Readonly<Record<string, (row: T) => boolean>>): string[] {
  return rows.length < MIN_ROWS_TO_JUDGE_A_FIELD
    ? []
    : Object.keys(hasField).filter((field) => !rows.some(hasField[field]))
}

/** The signal for the maintainer: the site has no error reporting, so it goes to the browser console. */
export function reportUncoveredFields<T>(
  fileName: string,
  rows: readonly T[],
  hasField: Readonly<Record<string, (row: T) => boolean>>,
): void {
  const fields = findUncoveredFields(rows, hasField)
  if (fields.length > 0) {
    console.error(`[master-data] No row of ${fileName} has: ${fields.join(", ")}`)
  }
}

/**
 * The same signal for a member the game added to one of its closed lists (a
 * unit, a rarity, a character). Pages show it under its raw name; the list to
 * extend is in `rules/`.
 */
export function reportUnknownMembers<T extends string | number>(
  field: string,
  values: Iterable<T>,
  isKnown: (value: T) => boolean,
): void {
  const unknown = [...new Set(values)].filter((value) => !isKnown(value))
  if (unknown.length > 0) {
    console.error(`[master-data] ${field} has values this build does not know: ${unknown.join(", ")}`)
  }
}
