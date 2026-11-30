import { describe, expect, it } from "bun:test"
import { parseInheritCaptchaMessage, resolveInheritCaptchaWsUrl } from "@/modules/tools/lib/inherit-captcha"

describe("parseInheritCaptchaMessage", () => {
  it("parses the server message types", () => {
    expect(parseInheritCaptchaMessage(JSON.stringify({ type: "frame", data: "abc" }))).toEqual({
      type: "frame",
      data: "abc",
      status: undefined,
    })
    expect(parseInheritCaptchaMessage(JSON.stringify({ type: "solved" }))).toEqual({
      type: "solved",
      data: undefined,
      status: undefined,
    })
    expect(parseInheritCaptchaMessage(JSON.stringify({ type: "busy", status: "x" }))).toEqual({
      type: "busy",
      data: undefined,
      status: "x",
    })
  })

  it("rejects junk and unknown types", () => {
    expect(parseInheritCaptchaMessage("not json")).toBeNull()
    expect(parseInheritCaptchaMessage(JSON.stringify({ type: "other" }))).toBeNull()
    expect(parseInheritCaptchaMessage(123)).toBeNull()
    expect(parseInheritCaptchaMessage(JSON.stringify("string"))).toBeNull()
  })
})

describe("resolveInheritCaptchaWsUrl", () => {
  it("builds wss from an absolute https base", () => {
    expect(resolveInheritCaptchaWsUrl("https://api.example.com")).toBe("wss://api.example.com/api/inherit/captcha/ws")
  })

  it("builds ws from the origin for a relative base", () => {
    expect(resolveInheritCaptchaWsUrl("/", "http://toolbox.local")).toBe("ws://toolbox.local/api/inherit/captcha/ws")
  })
})
