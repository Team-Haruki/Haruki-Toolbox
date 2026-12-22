import { describe, expect, it } from "bun:test"
import { resolveSafeRedirectTarget } from "./safe-redirect"

describe("resolveSafeRedirectTarget", () => {
  it("keeps paths on this site with their query", () => {
    for (const path of ["/", "/device?user_code=BCDF-GHJK", "/oauth2/login?login_challenge=abc123", "/user/settings#security"]) {
      expect(resolveSafeRedirectTarget(path)).toBe(path)
    }
    expect(resolveSafeRedirectTarget("  /user/settings  ")).toBe("/user/settings")
  })

  it("rejects external, protocol-relative and parser-confusable targets", () => {
    for (const value of [
      "https://evil.example/",
      "//evil.example/",
      "/\\evil.example",
      "/\\\\evil.example",
      "/\t/evil.example",
      "/\n/evil.example",
      "/..//evil.example",
      "javascript:alert(1)",
      "device",
      "",
    ]) {
      expect(resolveSafeRedirectTarget(value)).toBeNull()
    }
  })

  it("rejects anything that is not one string", () => {
    for (const value of [undefined, null, 42, ["/user/settings"], { path: "/" }]) {
      expect(resolveSafeRedirectTarget(value)).toBeNull()
    }
  })
})
