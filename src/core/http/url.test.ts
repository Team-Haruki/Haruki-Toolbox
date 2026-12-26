import { describe, expect, it } from "bun:test"
import { encodePathSegment, isDirectOnlyPath } from "@/core/http/url"

describe("isDirectOnlyPath", () => {
  it("keeps OAuth challenges, admin requests and transfer codes off the CDN", () => {
    expect(isDirectOnlyPath("/api/oauth2/login?login_challenge=c")).toBe(true)
    expect(isDirectOnlyPath("/api/oauth2/device/lookup")).toBe(true)
    expect(isDirectOnlyPath("/api/user/1/oauth2/authorizations")).toBe(true)
    expect(isDirectOnlyPath("/api/user/1/oauth2/authorizations/app/consents/c")).toBe(true)
    expect(isDirectOnlyPath("/api/admin/reauth")).toBe(true)
    expect(isDirectOnlyPath("/api/inherit/captcha/ws")).toBe(true)
    expect(isDirectOnlyPath("/api/user/reset-password/send")).toBe(true)
    expect(isDirectOnlyPath("/api/user/me/email-verification/verify")).toBe(true)
    expect(isDirectOnlyPath("/api/user/me")).toBe(false)
  })

  it("leaves other requests on the selected endpoint", () => {
    expect(isDirectOnlyPath("/api/user/me")).toBe(false)
    expect(isDirectOnlyPath("/api/user/1/game-account/jp/2")).toBe(false)
    expect(isDirectOnlyPath("")).toBe(false)
  })
})

describe("encodePathSegment", () => {
  it("escapes path separators", () => {
    expect(encodePathSegment("a/b c")).toBe("a%2Fb%20c")
  })
})
