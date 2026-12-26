import { describe, expect, it } from "bun:test"
import { AxiosError, type InternalAxiosRequestConfig } from "axios"
import { buildUserBatchReport, describeBanLeftovers, describeEmailUpdateError, describeRemainingSignIn, retryableBanIds } from "./action-outcome"

const t = (key: string, params?: Record<string, unknown>) =>
  params ? `${key.replace("adminUsers.outcome.", "")}(${Object.values(params).join(",")})` : key.replace("adminUsers.outcome.", "")

describe("describeBanLeftovers", () => {
  it("names the part of the clean-up that failed", () => {
    expect(describeBanLeftovers({ clearedSessions: true, revokedOAuthTokens: true }, t)).toBeNull()
    expect(describeBanLeftovers({ clearedSessions: false, revokedOAuthTokens: true }, t)).toBe("banSessionsLeft")
    expect(describeBanLeftovers({ clearedSessions: true, revokedOAuthTokens: false }, t)).toBe("banTokensLeft")
    expect(describeBanLeftovers({ clearedSessions: false, revokedOAuthTokens: false }, t)).toBe("banSessionsAndTokensLeft")
  })

  it("does not read a missing flag as a failure", () => {
    expect(describeBanLeftovers({}, t)).toBeNull()
  })
})

describe("buildUserBatchReport", () => {
  const names: Record<string, string> = { "1": "Miku", "2": "Rin" }
  const nameOf = (userId: string) => names[userId]

  it("has nothing to report when every user went through", () => {
    expect(buildUserBatchReport({ succeeded: 2, failed: [], incomplete: [] }, "ban", nameOf, t)).toBeNull()
  })

  it("names every user that failed and why", () => {
    const report = buildUserBatchReport({
      succeeded: 1,
      failed: [
        { userId: "1", success: false, code: "user_not_found", message: "user not found" },
        { userId: "2", success: false, code: "permission_denied", message: "insufficient permissions" },
        { userId: "3", success: false, code: "operation_failed", message: "failed to update user role" },
      ],
      incomplete: [],
    }, "role", nameOf, t)
    expect(report).toEqual({
      title: "batchTitle.role",
      succeeded: 1,
      failed: 3,
      incomplete: 0,
      problems: [
        { key: "1", id: "1", name: "Miku", reason: "userNotFound" },
        { key: "2", id: "2", name: "Rin", reason: "permissionDenied" },
        { key: "3", id: "3", name: "adminUsers.common.fallback", reason: "failedWithDetail(failed to update user role)" },
      ],
    })
  })

  it("reads the clean-up of a batch ban from the item's message", () => {
    const reasonFor = (message: string) => buildUserBatchReport(
      { succeeded: 0, failed: [], incomplete: [{ userId: "1", success: true, message }] }, "ban", nameOf, t
    )?.problems[0]?.reason
    expect(reasonFor("user banned, but failed to clear user sessions and revoke oauth tokens")).toBe("banSessionsAndTokensLeft")
    expect(reasonFor("user banned, but failed to clear user sessions")).toBe("banSessionsLeft")
    expect(reasonFor("user banned, but failed to revoke oauth tokens")).toBe("banTokensLeft")
    expect(reasonFor("something new")).toBe("something new")
  })

  it("says that a new admin needs a second factor first", () => {
    const report = buildUserBatchReport({
      succeeded: 0,
      failed: [{ userId: "1", success: false, code: "no_second_factor", message: "target user has no second factor" }],
      incomplete: [],
    }, "role", nameOf, t)
    expect(report?.problems[0]?.reason).toBe("backendMessages.targetNeedsSecondFactor")
  })

  it("says that a forced logout may only have had nothing to clear", () => {
    const report = buildUserBatchReport({
      succeeded: 0,
      failed: [{ userId: "1", success: false, code: "operation_failed", message: "failed to force logout user" }],
      incomplete: [],
    }, "forceLogout", nameOf, t)
    expect(report?.problems[0]?.reason).toBe("sessionsMaybeLeft")
  })
})

describe("describeRemainingSignIn", () => {
  it("names the ways in, not the second factors", () => {
    expect(describeRemainingSignIn(["lookup_secret", "oidc", "passkey", "password", "saml", "totp"], t)).toBe(
      "signInKeptWithPassword(signInMethods.linkedAccountsignInMethods.separatorsignInMethods.passkeysignInMethods.separatorsignInMethods.password)",
    )
    expect(describeRemainingSignIn(["passkey"], t)).toBe("signInKept(signInMethods.passkey)")
  })

  it("says nothing when it is not known or nothing is left", () => {
    expect(describeRemainingSignIn(undefined, t)).toBeNull()
    expect(describeRemainingSignIn(["totp"], t)).toBeNull()
  })
})

describe("retryableBanIds", () => {
  it("leaves out whom another ban cannot help", () => {
    expect(retryableBanIds({
      succeeded: 1,
      failed: [
        { userId: "1", success: false, code: "user_not_found", message: "user not found" },
        { userId: "2", success: false, code: "permission_denied", message: "insufficient permissions" },
        { userId: "3", success: false, code: "operation_failed", message: "failed to ban user" },
      ],
      incomplete: [{ userId: "4", success: true, code: "access_cleanup_failed", message: "user banned, but failed to clear user sessions" }],
    })).toEqual(["3", "4"])
  })
})

describe("describeEmailUpdateError", () => {
  const refusal = (status: number, message: string) => {
    const config = {} as InternalAxiosRequestConfig
    return new AxiosError("request failed", "ERR", config, {}, { data: { status, message }, status, statusText: "", headers: {}, config })
  }

  it("tells a half-made change from one that was refused", () => {
    expect(describeEmailUpdateError(refusal(500, "email updated in identity provider but failed to sync local record"), t)).toBe("emailHalfUpdated")
    expect(describeEmailUpdateError(refusal(409, "email already in use"), t)).toBe("emailTaken")
  })
})
