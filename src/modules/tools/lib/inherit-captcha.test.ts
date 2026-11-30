import { describe, expect, it } from "bun:test"
import {
  INHERIT_CAPTCHA_MESSAGE_SOURCE,
  parseInheritCaptchaMessage,
  resolveInheritCaptchaUrl,
} from "@/modules/tools/lib/inherit-captcha"

describe("parseInheritCaptchaMessage", () => {
  it("accepts the known statuses from our source", () => {
    for (const status of ["success", "store_failed", "error"] as const) {
      expect(parseInheritCaptchaMessage({ source: INHERIT_CAPTCHA_MESSAGE_SOURCE, status })).toEqual({ status, error: undefined })
    }
  })

  it("keeps the error string only on error", () => {
    expect(parseInheritCaptchaMessage({ source: INHERIT_CAPTCHA_MESSAGE_SOURCE, status: "error", error: "abandoned" })).toEqual({
      status: "error",
      error: "abandoned",
    })
  })

  it("rejects foreign or malformed messages", () => {
    expect(parseInheritCaptchaMessage(null)).toBeNull()
    expect(parseInheritCaptchaMessage("success")).toBeNull()
    expect(parseInheritCaptchaMessage({ source: "other", status: "success" })).toBeNull()
    expect(parseInheritCaptchaMessage({ source: INHERIT_CAPTCHA_MESSAGE_SOURCE, status: "done" })).toBeNull()
    expect(parseInheritCaptchaMessage({ source: INHERIT_CAPTCHA_MESSAGE_SOURCE })).toBeNull()
  })
})

describe("resolveInheritCaptchaUrl", () => {
  it("builds an absolute URL from an absolute API base", () => {
    expect(resolveInheritCaptchaUrl("https://api.example.com", "jp")).toBe("https://api.example.com/api/inherit/captcha/jp")
  })

  it("trims a trailing slash and resolves a relative base against the origin", () => {
    expect(resolveInheritCaptchaUrl("/", "en", "https://toolbox.example.com")).toBe("https://toolbox.example.com/api/inherit/captcha/en")
  })
})
