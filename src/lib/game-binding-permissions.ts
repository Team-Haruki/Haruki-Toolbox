import { asRecord, readBoolean } from "@/lib/record-utils"

export interface SuitePermissions {
    allowPublicApi: boolean
    allowSakura: boolean
    allow8823: boolean
    allowResona: boolean
}

export interface MysekaiPermissions {
    allowPublicApi: boolean
    allow8823: boolean
    allowResona: boolean
}

const DEFAULT_SUITE_PERMISSIONS: SuitePermissions = {
    allowPublicApi: false,
    allowSakura: false,
    allow8823: false,
    allowResona: false,
}

const DEFAULT_MYSEKAI_PERMISSIONS: MysekaiPermissions = {
    allowPublicApi: false,
    allow8823: false,
    allowResona: false,
}

export function normalizeSuitePermissions(value: unknown): SuitePermissions {
    const record = asRecord(value)
    if (!record) return { ...DEFAULT_SUITE_PERMISSIONS }
    return {
        allowPublicApi: readBoolean(record, ["allowPublicApi"]),
        allowSakura: readBoolean(record, ["allowSakura"]),
        allow8823: readBoolean(record, ["allow8823"]),
        allowResona: readBoolean(record, ["allowResona"]),
    }
}

export function normalizeMysekaiPermissions(value: unknown): MysekaiPermissions {
    const record = asRecord(value)
    if (!record) return { ...DEFAULT_MYSEKAI_PERMISSIONS }
    return {
        allowPublicApi: readBoolean(record, ["allowPublicApi"]),
        allow8823: readBoolean(record, ["allow8823"]),
        allowResona: readBoolean(record, ["allowResona"]),
    }
}
