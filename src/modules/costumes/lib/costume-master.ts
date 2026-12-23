import { isRecord } from "@/lib/record-utils"
import { restoreCompactTable } from "@/shared/sekai/compact-master"
import type { HarukiCostumeMasterData } from "../vendor/haruki-3d-engine/haruki-3d-engine-costume-shop.js"

/** The tables the engine needs; `costume3dSources` (the rack's filters) may be missing. */
const REQUIRED_TABLES = [
  "gameCharacters",
  "gameCharacterUnits",
  "gameCharacterUnit3dMotions",
  "character3ds",
  "costume3ds",
  "costume3dModels",
  "costume3dModelNotAvailablePatterns",
  "costume3dModelDefaultHairs",
] as const satisfies readonly (keyof HarukiCostumeMasterData)[]

/** One character's rows from the file with every table in columns; a table without rows is an empty list there. */
export function restoreCharacterMaster(data: unknown, version: string | undefined): HarukiCostumeMasterData {
  if (!isRecord(data)) {
    throw new Error("Invalid compact character file")
  }
  const table = (name: string) => {
    const columns = data[name]
    return Array.isArray(columns) && columns.length === 0 ? [] : restoreCompactTable(columns)
  }
  const tables = Object.fromEntries(REQUIRED_TABLES.map((name) => [name, table(name)])) as Record<(typeof REQUIRED_TABLES)[number], unknown[]>
  return {
    ...tables,
    ...(data.costume3dSources === undefined ? {} : { costume3dSources: table("costume3dSources") }),
    ...(version === undefined ? {} : { version }),
  }
}
