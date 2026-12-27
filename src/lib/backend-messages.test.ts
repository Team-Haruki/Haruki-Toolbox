import { describe, expect, test } from "bun:test"
import zhCNCore from "@/shared/i18n/messages/zh-CN/zh-CN-core"
import enUSCore from "@/shared/i18n/messages/en-US/en-US-core"
import { BACKEND_MESSAGE_KEYS, resolveBackendMessage } from "./backend-messages"

function hasKey(bundle: Record<string, unknown>, key: string): boolean {
  let node: unknown = bundle
  for (const part of key.split(".")) {
    if (!node || typeof node !== "object") return false
    node = (node as Record<string, unknown>)[part]
  }
  return typeof node === "string" && node.length > 0
}

describe("resolveBackendMessage", () => {
  test("matches exact messages case-insensitively and trimmed", () => {
    expect(resolveBackendMessage("user not authenticated")).toEqual({ key: "backendMessages.notAuthenticated" })
    expect(resolveBackendMessage("  User Not Authenticated ")).toEqual({ key: "backendMessages.notAuthenticated" })
    expect(resolveBackendMessage("Retrieve mysekai data failed, it seems you may not have completed the tutorial yet.")).toEqual({
      key: "backendMessages.mysekaiRetrieveFailed",
    })
    expect(resolveBackendMessage("Player data not found.")).toEqual({ key: "backendMessages.playerDataNotFound" })
    expect(resolveBackendMessage("this game account is already bound by another user")).toEqual({ key: "backendMessages.accountBoundByAnotherUser" })
  })

  test("knows the refusals of backend 9.9.0", () => {
    const key = (message: string) => resolveBackendMessage(message)?.key.replace("backendMessages.", "")
    expect(key("upload is too large")).toBe("uploadTooLarge")
    expect(key("too many large uploads are being processed, please try again later")).toBe("uploadsBusy")
    expect(key("account owner is banned")).toBe("uploadOwnerBanned")
    expect(key("cn mysekai upload is not allowed")).toBe("uploadCNMysekai")
    expect(key("upload is not allowed for this bound account")).toBe("uploadNotAllowed")
    expect(key("challenge is too long")).toBe("oauthChallengeTooLong")
    expect(key("too many requests")).toBe("rateLimited")
    expect(key("bearer must be entered again when the callback origin changes")).toBe("webhookBearerRequired")
    expect(key("oauth grant store is not configured")).toBe("oauthGrantStoreMissing")
    expect(key("verification code not found or expired")).toBe("codeInvalidOrExpired")
    expect(key("verification code is invalid")).toBe("invalidVerificationCode")
    // Bot registration and the QQ binding: the code is used up, trying it again cannot help.
    expect(key("too many verification attempts, please request a new code")).toBe("codeTooManyAttempts")
    expect(key("too many verification attempts; request a new code")).toBe("codeTooManyAttempts")
  })

  test("maps the generic permission bodies to one forbidden text", () => {
    expect(resolveBackendMessage("forbidden")).toEqual({ key: "backendMessages.forbidden" })
    expect(resolveBackendMessage("Permission denied")).toEqual({ key: "backendMessages.forbidden" })
    expect(resolveBackendMessage("insufficient permissions")).toEqual({ key: "backendMessages.forbidden" })
    // Specific 403 bodies keep their own, more helpful text.
    expect(resolveBackendMessage("forbidden: binding is locked by administrator")).toEqual({ key: "backendMessages.bindingLocked" })
    expect(resolveBackendMessage("reauthentication required")).toEqual({ key: "backendMessages.reauthRequired" })
    expect(resolveBackendMessage("administrator access requires two-factor authentication"))
      .toEqual({ key: "backendMessages.adminSecondFactorRequired" })
  })

  test("matches prefixes and captures the inherit code", () => {
    expect(resolveBackendMessage("ticket quota exceeded (3/3)")).toEqual({ key: "backendMessages.ticketQuotaExceeded" })
    expect(resolveBackendMessage("failed to parse suite data: unexpected end of JSON")).toEqual({ key: "backendMessages.suiteParseFailed" })
    expect(resolveBackendMessage("inherit failed")).toEqual({ key: "backendMessages.inheritFailed", params: undefined })
    expect(resolveBackendMessage("inherit failed: 10005")).toEqual({ key: "backendMessages.inheritFailedWithCode", params: { code: "10005" } })
  })

  test("returns null for unknown or empty input", () => {
    expect(resolveBackendMessage("")).toBeNull()
    expect(resolveBackendMessage(undefined)).toBeNull()
    expect(resolveBackendMessage("Your account has been banned")).toBeNull()
    expect(resolveBackendMessage("ticket is closed for business")).toBeNull()
  })

  test("every mapped key exists in zh-CN and en-US", () => {
    for (const key of BACKEND_MESSAGE_KEYS) {
      expect(hasKey(zhCNCore, key)).toBe(true)
      expect(hasKey(enUSCore, key)).toBe(true)
    }
  })
})
