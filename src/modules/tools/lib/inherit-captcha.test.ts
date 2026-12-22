import { describe, expect, it } from "bun:test"
import {
  inheritCaptchaClickPoint,
  inheritCaptchaErrorReason,
  parseInheritCaptchaMessage,
  resolveInheritCaptchaWsUrl,
} from "@/modules/tools/lib/inherit-captcha"

describe("parseInheritCaptchaMessage", () => {
  it("parses the server message types", () => {
    expect(parseInheritCaptchaMessage(JSON.stringify({ type: "frame", data: "abc", width: 400, height: 534 }))).toEqual({
      type: "frame",
      data: "abc",
      width: 400,
      height: 534,
      status: undefined,
    })
    expect(parseInheritCaptchaMessage(JSON.stringify({ type: "solved", status: "ok" }))?.type).toBe("solved")
    expect(parseInheritCaptchaMessage(JSON.stringify({ type: "already_valid" }))?.type).toBe("already_valid")
    expect(parseInheritCaptchaMessage(JSON.stringify({ type: "busy", status: "x" }))).toMatchObject({ type: "busy", status: "x" })
    expect(parseInheritCaptchaMessage(JSON.stringify({ type: "error", status: "idle_timeout" }))).toMatchObject({
      type: "error",
      status: "idle_timeout",
    })
  })

  it("drops a frame size that is not a positive number", () => {
    const message = parseInheritCaptchaMessage(JSON.stringify({ type: "frame", data: "abc", width: "400", height: -1 }))
    expect(message?.width).toBeUndefined()
    expect(message?.height).toBeUndefined()
  })

  it("rejects junk and unknown types", () => {
    expect(parseInheritCaptchaMessage("not json")).toBeNull()
    expect(parseInheritCaptchaMessage(JSON.stringify({ type: "token", data: "secret" }))).toBeNull()
    expect(parseInheritCaptchaMessage(JSON.stringify({ type: "other" }))).toBeNull()
    expect(parseInheritCaptchaMessage(123)).toBeNull()
    expect(parseInheritCaptchaMessage(JSON.stringify("string"))).toBeNull()
  })
})

describe("inheritCaptchaErrorReason", () => {
  it("tells a timeout from a session that could not run", () => {
    expect(inheritCaptchaErrorReason("idle_timeout")).toBe("timeout")
    expect(inheritCaptchaErrorReason("timeout")).toBe("timeout")
    expect(inheritCaptchaErrorReason("verification_lost")).toBe("verification_lost")
    expect(inheritCaptchaErrorReason("token_store_failed")).toBe("verification_lost")
    expect(inheritCaptchaErrorReason("challenge_load_failed")).toBe("unavailable")
    expect(inheritCaptchaErrorReason("captcha_service_unreachable")).toBe("unavailable")
    expect(inheritCaptchaErrorReason(undefined)).toBe("unavailable")
  })
})

describe("resolveInheritCaptchaWsUrl", () => {
  it("builds the socket URL from a relative or absolute API base", () => {
    expect(resolveInheritCaptchaWsUrl("", "https://toolbox.example")).toBe("wss://toolbox.example/api/inherit/captcha/ws")
    expect(resolveInheritCaptchaWsUrl("/backend/", "http://localhost:4173")).toBe("ws://localhost:4173/backend/api/inherit/captcha/ws")
    expect(resolveInheritCaptchaWsUrl("https://api.example/", "https://toolbox.example")).toBe("wss://api.example/api/inherit/captcha/ws")
    expect(resolveInheritCaptchaWsUrl("http://127.0.0.1:9")).toBe("ws://127.0.0.1:9/api/inherit/captcha/ws")
  })
})

describe("inheritCaptchaClickPoint", () => {
  const frame = { width: 400, height: 534 }

  it("scales a pointer position to frame pixels", () => {
    // The challenge drawn at half size, 20 px from the left and 10 px from the top.
    const rect = { left: 20, top: 10, width: 200, height: 267 }
    expect(inheritCaptchaClickPoint(20, 10, rect, frame)).toEqual({ x: 0, y: 0 })
    expect(inheritCaptchaClickPoint(120, 143.5, rect, frame)).toEqual({ x: 200, y: 267 })
    expect(inheritCaptchaClickPoint(220, 277, rect, frame)).toEqual({ x: 400, y: 534 })
  })

  it("ignores a position outside the challenge or a challenge with no size", () => {
    const rect = { left: 0, top: 0, width: 400, height: 534 }
    expect(inheritCaptchaClickPoint(-1, 10, rect, frame)).toBeNull()
    expect(inheritCaptchaClickPoint(10, 540, rect, frame)).toBeNull()
    expect(inheritCaptchaClickPoint(10, 10, { left: 0, top: 0, width: 0, height: 0 }, frame)).toBeNull()
  })
})
