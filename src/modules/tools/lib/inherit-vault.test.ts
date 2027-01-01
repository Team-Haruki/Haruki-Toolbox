import { describe, expect, it } from "bun:test"
import { formatWait } from "@/lib/retry-after"
import {
  isVaultCodeLive,
  normalizeRevealedCode,
  normalizeVaultEntries,
  normalizeVaultKeyStatus,
  resolveUnlockMode,
  toUnlockBody,
} from "@/modules/tools/lib/inherit-vault"
import { describeInheritApiError, describeJobError, describeJobWarning, describeSubstepNote, formatInheritRemaining } from "@/modules/tools/lib/inherit-messages"
import { INHERIT_JOB_STEPS, KNOWN_JOB_ERROR_CODES, normalizeInheritJob, type InheritJob } from "@/modules/tools/lib/inherit-job"
import enUSTools from "@/shared/i18n/messages/en-US/en-US-tools"
import zhCNTools from "@/shared/i18n/messages/zh-CN/zh-CN-tools"

const t = (key: string, params?: Record<string, unknown>) => (params ? `${key} ${JSON.stringify(params)}` : key)

describe("vault payloads", () => {
  it("parses entries newest first as sent", () => {
    const entries = normalizeVaultEntries([
      { id: "a", server: "en", game_user_id_masked: "16***363", job_id: "j", created_at: "2026-10-30T00:00:00Z",
        credential_expires_at: "2026-11-06T00:00:00Z", has_code: true, code_issued_at: "2026-10-30T00:00:00Z",
        code_expires_at: "2026-10-31T00:00:00Z", readable: true, pending: true },
      { id: "b", server: "jp", has_code: false, readable: false },
      { nothing: true },
    ])
    expect(entries.map((entry) => entry.id)).toEqual(["a", "b"])
    expect(entries[0]).toMatchObject({ server: "en", hasCode: true, pending: true, readable: true })
    expect(entries[1]).toMatchObject({ server: "jp", hasCode: false, readable: false, codeExpiresAt: null })
  })

  it("parses the key status for both identity kinds", () => {
    expect(normalizeVaultKeyStatus({ initialized: true, kind: "password", key_version: 1 })).toMatchObject({ initialized: true, kind: "password" })
    expect(normalizeVaultKeyStatus({ initialized: false, kind: "pin", identity_has_password: false })).toMatchObject({
      initialized: false,
      kind: "pin",
      identityHasPassword: false,
    })
  })

  it("parses a reveal or re-issue answer with its warnings", () => {
    expect(normalizeRevealedCode({ inherit_id: "ID", password: "PW", code_expires_at: "2026-10-31T00:00:00Z",
      warnings: [{ code: "vault_store_failed", message: "m" }] })).toEqual({
      inheritId: "ID",
      password: "PW",
      expiresAt: "2026-10-31T00:00:00Z",
      warnings: [{ code: "vault_store_failed", message: "m" }],
    })
    expect(normalizeRevealedCode({ inherit_id: "ID" })).toBeNull()
  })

  it("sends only the unlock fields that carry something", () => {
    expect(toUnlockBody({ password: "new", previousPassword: "old" })).toEqual({ password: "new", previous_password: "old" })
    expect(toUnlockBody({ vaultPin: "12345678" })).toEqual({ vault_pin: "12345678" })
  })

  it("treats a code as live until it expires", () => {
    const entry = { hasCode: true, codeExpiresAt: "2026-10-31T00:00:00Z" }
    expect(isVaultCodeLive(entry, Date.parse("2026-10-30T23:59:59Z"))).toBe(true)
    expect(isVaultCodeLive(entry, Date.parse("2026-10-31T00:00:01Z"))).toBe(false)
    expect(isVaultCodeLive({ hasCode: false, codeExpiresAt: null }, 0)).toBe(false)
  })
})

describe("password or PIN", () => {
  it("follows the key status the backend reports for each kind of account", () => {
    // A password account before and after its vault exists.
    expect(resolveUnlockMode(normalizeVaultKeyStatus({ initialized: false, kind: "password", identity_has_password: true })))
      .toEqual({ kind: "password", initialized: false })
    expect(resolveUnlockMode(normalizeVaultKeyStatus({ initialized: true, kind: "password", key_version: 1 })))
      .toEqual({ kind: "password", initialized: true })
    // A Google / Apple / passkey account: never a password field.
    expect(resolveUnlockMode(normalizeVaultKeyStatus({ initialized: false, kind: "pin", identity_has_password: false })))
      .toEqual({ kind: "pin", initialized: false })
    expect(resolveUnlockMode(normalizeVaultKeyStatus({ initialized: true, kind: "pin", key_version: 1 })))
      .toEqual({ kind: "pin", initialized: true })
  })

  it("prefers the live key status over the job's creation-time hint", () => {
    // The PIN vault was reset in the confirm step: a new PIN is set, typed twice.
    expect(resolveUnlockMode({ kind: "pin", initialized: false }, { kind: "pin", initialized: true }))
      .toEqual({ kind: "pin", initialized: false })
    // A PIN vault reset after the account added a password: the password is asked now.
    expect(resolveUnlockMode({ kind: "password", initialized: false }, { kind: "pin", initialized: true }))
      .toEqual({ kind: "password", initialized: false })
  })

  it("falls back to the job hint, then to the password, when the key status is unknown", () => {
    expect(resolveUnlockMode(null, { kind: "pin", initialized: false })).toEqual({ kind: "pin", initialized: false })
    expect(resolveUnlockMode(undefined, null)).toEqual({ kind: "password", initialized: true })
  })

  it("reads an unknown or missing kind as the password", () => {
    expect(normalizeVaultKeyStatus({ initialized: true }).kind).toBe("password")
    expect(normalizeVaultKeyStatus({ initialized: true, kind: "passkey" }).kind).toBe("password")
  })
})

function inheritJobWithSteps(statuses: Partial<Record<(typeof INHERIT_JOB_STEPS)[number], string>>): InheritJob {
  const job = normalizeInheritJob({
    id: "job-1",
    server: "jp",
    upload_type: "suite",
    new_password_mode: "reuse",
    status: "failed",
    current_step: "preview",
    steps: INHERIT_JOB_STEPS.map((name) => ({ name, status: statuses[name] ?? "pending" })),
    created_at: "2026-11-02T00:00:00Z",
    updated_at: "2026-11-02T00:00:00Z",
  })
  if (!job) throw new Error("fixture did not parse")
  return job
}

describe("inherit messages", () => {
  it("translates known codes, adds Retry-After, and falls back to the backend message", () => {
    expect(describeInheritApiError(t, { code: "password_invalid", message: "密码错误", status: 403 })).toBe("tools.uploadData.inheritErrors.password_invalid")
    // Retry-After wraps the error text in one message (a parenthetical), not a second sentence.
    expect(describeInheritApiError(t, { code: "server_busy", message: "", status: 429, retryAfter: 30 }))
      .toBe(`tools.uploadData.inheritErrors.retryAfter ${JSON.stringify({ message: "tools.uploadData.inheritErrors.server_busy", wait: formatWait(30) })}`)
    expect(describeInheritApiError(t, { code: "brand_new_code", message: "后端文案", status: 400 })).toBe("后端文案")
    expect(describeInheritApiError(t, { code: "", message: "Network Error", status: 0 })).toBe("tools.uploadData.inheritErrors.network")
  })

  it("translates job errors", () => {
    expect(describeJobError(t, { code: "execute_uncertain", message: "" })).toBe("tools.uploadData.inheritJob.errors.execute_uncertain")
    expect(describeJobError(t, { code: "unknown_future", message: "后端" })).toBe("后端")
    const outdated = { code: "game_version_outdated", message: "后端" }
    expect(describeJobError(t, outdated)).toBe("tools.uploadData.inheritJob.errors.game_version_outdated")
    expect(describeJobError(t, outdated, inheritJobWithSteps({ preview: "failed" }))).toBe("tools.uploadData.inheritJob.errors.game_version_outdated")
    expect(describeJobError(t, outdated, inheritJobWithSteps({ execute: "done", fetch_suite: "failed" })))
      .toBe("tools.uploadData.inheritJob.errors.game_version_outdated_after_transfer")
    expect(describeJobWarning(t, { code: "game_version_outdated", message: "后端" })).toBe("tools.uploadData.inheritJob.warnings.game_version_outdated")
  })

  it("says in the page's language why a sub-step failed", () => {
    const key = "tools.uploadData.inheritJob.substepNotes"
    for (const status of ["failed", "warning"] as const) {
      expect(describeSubstepNote(t, { status, note: "network error" })).toBe(`${key}.network`)
      expect(describeSubstepNote(t, { status, note: "maintenance" })).toBe(`${key}.maintenance`)
      expect(describeSubstepNote(t, { status, note: "unchanged" })).toBe(`${key}.unchanged`)
      expect(describeSubstepNote(t, { status, note: "status 403" })).toBe(`${key}.status {"status":"403"}`)
      // Reasons this build does not know stay readable in a screenshot.
      for (const note of ["error", "status", "status 403 x", "constructor"]) {
        expect(describeSubstepNote(t, { status, note })).toBe(`${key}.other ${JSON.stringify({ note })}`)
      }
      expect(describeSubstepNote(t, { status, note: "" })).toBe("")
    }
    // The versions a refresh found are no failure.
    expect(describeSubstepNote(t, { status: "done", note: "login data=6.0.0 asset=6.0.1" })).toBe("login data=6.0.0 asset=6.0.1")
  })

  it("does not call a transfer uncertain that certainly happened", () => {
    const uncertain = { code: "execute_uncertain", message: "" }
    const base = "tools.uploadData.inheritJob.errors.execute_uncertain"
    expect(describeJobError(t, uncertain, { ...inheritJobWithSteps({}), codeState: "unknown" })).toBe(base)
    expect(describeJobError(t, uncertain, { ...inheritJobWithSteps({}), codeState: "used" })).toBe(`${base}_after_transfer`)
  })

  it("has a text for every job error, and leaves it to the code's own line whether the code still works", () => {
    for (const bundle of [zhCNTools, enUSTools]) {
      const errors: Record<string, string> = bundle.tools.uploadData.inheritJob.errors
      expect(KNOWN_JOB_ERROR_CODES.filter((code) => !errors[code])).toEqual([])
      expect(Object.values(errors).filter((text) => /仍然有效|still valid/.test(text))).toEqual([])
    }
  })

  it("formats a countdown from the catalog strings", () => {
    expect(formatInheritRemaining(t, 3_725_000, 0)).toBe('catalog.countdown.hours {"hours":1} catalog.countdown.minutes {"minutes":2}')
    expect(formatInheritRemaining(t, 0, 1)).toBeNull()
    expect(formatInheritRemaining(t, null, 0)).toBeNull()
  })
})
