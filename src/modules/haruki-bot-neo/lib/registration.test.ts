import { describe, expect, it } from "bun:test"
import { AxiosError, type InternalAxiosRequestConfig } from "axios"
import {
  checkQQNumber,
  checkVerificationCode,
  isQQNumberLimit,
  resolveStepState,
  toRegisteredBot,
} from "./registration"

describe("bot neo registration helpers", () => {
  it("accepts a 5–12 digit QQ number and trims it", () => {
    expect(checkQQNumber(" 1234567890 ")).toEqual({ ok: true, value: 1234567890 })
    expect(checkQQNumber("10000")).toEqual({ ok: true, value: 10000 })
    expect(checkQQNumber("123456789012")).toEqual({ ok: true, value: 123456789012 })
  })

  it("tells an empty QQ number from a malformed one", () => {
    expect(checkQQNumber("   ")).toEqual({ ok: false, issue: "missing" })
    expect(checkQQNumber("1234")).toEqual({ ok: false, issue: "invalid" })
    expect(checkQQNumber("0123456")).toEqual({ ok: false, issue: "invalid" })
    expect(checkQQNumber("1234567890123")).toEqual({ ok: false, issue: "invalid" })
    expect(checkQQNumber("12345a")).toEqual({ ok: false, issue: "invalid" })
  })

  it("tells the limit of one number from those of the person and the address", () => {
    const limited = (message: string) => {
      const config = {} as InternalAxiosRequestConfig
      return new AxiosError("refused", "ERR", config, {}, { data: { status: 429, message }, status: 429, statusText: "", headers: {}, config })
    }
    expect(isQQNumberLimit(limited("too many verification emails sent to this QQ (retry after 3480s)"))).toBe(true)
    expect(isQQNumberLimit(limited("too many verification emails sent by this user (retry after 48s)"))).toBe(false)
    expect(isQQNumberLimit(limited("too many requests from this IP (retry after 48s)"))).toBe(false)
    expect(isQQNumberLimit(new Error("sent to this QQ"))).toBe(false)
  })

  it("accepts only a six-digit verification code", () => {
    expect(checkVerificationCode(" 012345 ")).toEqual({ ok: true, value: "012345" })
    expect(checkVerificationCode("")).toEqual({ ok: false, issue: "missing" })
    expect(checkVerificationCode("12345")).toEqual({ ok: false, issue: "invalid" })
    expect(checkVerificationCode("1234567")).toEqual({ ok: false, issue: "invalid" })
    expect(checkVerificationCode("12a456")).toEqual({ ok: false, issue: "invalid" })
  })

  it("places each step before, at or after the current one", () => {
    expect(resolveStepState("input", "input")).toBe("current")
    expect(resolveStepState("verify", "input")).toBe("upcoming")
    expect(resolveStepState("input", "verify")).toBe("done")
    expect(resolveStepState("verify", "result")).toBe("done")
    expect(resolveStepState("result", "result")).toBe("current")
  })

  it("hands the new bot to the config generator", () => {
    expect(toRegisteredBot({ bot_id: "91145149", credential: "fake-credential", owner_id: 10001 }, "20002"))
      .toEqual({ ownerId: "10001", botId: 91145149, credential: "fake-credential" })
    expect(toRegisteredBot({ bot_id: "91145149", credential: "fake-credential", ownerId: " 30003 " }, "20002").ownerId).toBe("30003")
    expect(toRegisteredBot({ bot_id: "not a number", credential: "fake-credential" }, "20002").botId).toBeNull()
  })

  it("falls back to the registered QQ number as the owner", () => {
    expect(toRegisteredBot({ bot_id: "91145149", credential: "fake-credential" }, " 20002 ").ownerId).toBe("20002")
  })
})
