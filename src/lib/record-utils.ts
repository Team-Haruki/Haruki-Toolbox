import type { EntityId } from "@/types/common"

export type UnknownRecord = Record<string, unknown>

export function isRecord(value: unknown): value is UnknownRecord {
    return typeof value === "object" && value !== null && !Array.isArray(value)
}

export function asRecord(value: unknown): UnknownRecord | null {
    return isRecord(value) ? value : null
}

export function isPositiveInteger(value: unknown): value is number {
    return typeof value === "number" && Number.isInteger(value) && value > 0
}

/** The value if it is a positive integer. Text is not one, whatever it says: see `parsePositiveInteger`. */
export function asPositiveInteger(value: unknown): number | null {
    return isPositiveInteger(value) ? value : null
}

/** Reads a positive integer from a number or from the text of one, as in a query or a form field. */
export function parsePositiveInteger(value: unknown): number | null {
    return asPositiveInteger(typeof value === "string" ? Number(value) : value)
}

function readFirst(record: UnknownRecord, keys: readonly string[]): unknown {
    for (const key of keys) {
        const value = record[key]
        if (value !== undefined) {
            return value
        }
    }
    return undefined
}

export function readString(
    record: UnknownRecord,
    keys: readonly string[],
    fallback = ""
): string {
    const value = readFirst(record, keys)
    if (value === undefined || value === null) return fallback
    return String(value)
}

function timestampToIsoString(value: number): string | null {
    const milliseconds = value > 9_999_999_999 ? value : value * 1000
    const date = new Date(milliseconds)
    return Number.isNaN(date.valueOf()) ? null : date.toISOString()
}

function normalizeDateValue(value: unknown): string | null {
    if (typeof value === "number" && Number.isFinite(value)) {
        return timestampToIsoString(value)
    }
    if (typeof value !== "string") {
        return null
    }

    const trimmed = value.trim()
    if (!trimmed) {
        return null
    }
    const numeric = Number(trimmed)
    return Number.isFinite(numeric) ? timestampToIsoString(numeric) ?? trimmed : trimmed
}

export function readDateString(
    record: UnknownRecord | null,
    keys: readonly string[]
): string {
    if (!record) {
        return ""
    }

    for (const key of keys) {
        const normalized = normalizeDateValue(record[key])
        if (normalized) {
            return normalized
        }
    }
    return ""
}

/** The first of the keys that holds a number, or the text of one; empty text holds none. */
export function readNumber(record: UnknownRecord | null, keys: readonly string[]): number | null {
    if (!record) return null

    for (const key of keys) {
        const value = record[key]
        const parsed = typeof value === "string" && value.trim() !== "" ? Number(value) : value
        if (typeof parsed === "number" && Number.isFinite(parsed)) {
            return parsed
        }
    }
    return null
}

export function readOptionalString(
    record: UnknownRecord,
    keys: readonly string[]
): string | undefined {
    const value = readFirst(record, keys)
    if (value === undefined || value === null) return undefined
    return String(value)
}

export function readBoolean(
    record: UnknownRecord,
    keys: readonly string[],
    fallback = false
): boolean {
    const value = readFirst(record, keys)
    if (value === undefined || value === null) return fallback

    if (typeof value === "boolean") return value
    if (typeof value === "number") return value !== 0
    if (typeof value === "string") {
        const normalized = value.trim().toLowerCase()
        if (normalized === "true" || normalized === "1") return true
        if (normalized === "false" || normalized === "0") return false
    }

    return fallback
}

export function readStringArray(
    record: UnknownRecord,
    keys: readonly string[]
): string[] {
    const value = readFirst(record, keys)
    if (Array.isArray(value)) {
        return value
            .map((item) => String(item ?? "").trim())
            .filter((item) => item !== "")
    }

    if (typeof value === "string") {
        const normalized = value.trim()
        return normalized ? [normalized] : []
    }

    return []
}

export function readRecord(
    record: UnknownRecord,
    keys: readonly string[]
): UnknownRecord | null {
    const value = readFirst(record, keys)
    return asRecord(value)
}

export function normalizeEntityId(value: unknown): EntityId {
    if (typeof value === "number" && Number.isFinite(value)) return value
    if (typeof value === "bigint") return value.toString()

    const text = String(value ?? "").trim()
    if (text === "") return ""

    return text
}
