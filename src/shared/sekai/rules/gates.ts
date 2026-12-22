import { normalizeCatalogNumber, normalizeCatalogRecords } from "../catalog"
import { normalizeUnitName } from "./units"

/**
 * MYSEKAI gate id → the unit it boosts, from the `mysekaiGates` file. "" for
 * a gate of no single unit (the shuffle gate jp has since 7.0).
 */
export function readMysekaiGateUnits(rawMysekaiGates: unknown): Map<number, string> {
  const units = new Map<number, string>()
  for (const record of normalizeCatalogRecords(rawMysekaiGates)) {
    const id = normalizeCatalogNumber(record.id)
    if (id != null && id > 0) {
      units.set(id, normalizeUnitName(record.unit))
    }
  }
  return units
}
