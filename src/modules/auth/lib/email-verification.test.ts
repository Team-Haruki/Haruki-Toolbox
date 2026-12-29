import { afterEach, beforeEach, describe, expect, it } from "bun:test"
import { AxiosError, type AxiosResponse, type InternalAxiosRequestConfig } from "axios"
import { FakeSessionServices, account, refused } from "@/core/session/session-test-support"
import { DEFAULT_LOCALE, setI18nLocale } from "@/shared/i18n"
import { sendVerificationCode, submitVerificationCode } from "../api/email-verification"
import { normalizeVerificationCode, readVerificationProblem } from "./email-verification"

beforeEach(() => setI18nLocale(DEFAULT_LOCALE))

function refusal(status: number, message: string, headers: Record<string, string> = {}) {
  const response = { status, data: { status, message }, headers } as unknown as AxiosResponse
  return new AxiosError("refused", undefined, {} as InternalAxiosRequestConfig, null, response)
}

describe("normalizeVerificationCode", () => {
  it("takes eight digits, however they were copied", () => {
    expect(normalizeVerificationCode("12345678")).toBe("12345678")
    expect(normalizeVerificationCode(" 1234 5678\n")).toBe("12345678")
  })

  it("refuses what cannot be a code, so no attempt is lost", () => {
    // The last one is Kratos' own length.
    for (const value of ["", "1234567", "123456789", "1234567a", "１２３４５６７８", "123456"]) {
      expect(normalizeVerificationCode(value)).toBeNull()
    }
  })
})

describe("readVerificationProblem", () => {
  it("leaves an ended session and a changed address to the page", () => {
    expect(readVerificationProblem(refusal(401, "invalid user session"), "send").kind).toBe("session")
    expect(readVerificationProblem(refusal(409, "the email address has changed, please request a new code"), "verify"))
      .toEqual({ kind: "address", message: "邮箱刚刚换过，请重新发送验证码", seconds: 0 })
  })

  it("keeps a refused code at its field", () => {
    expect(readVerificationProblem(refusal(400, "invalid verification code"), "verify"))
      .toEqual({ kind: "code", message: "验证码不正确。请检查后重新输入。", seconds: 0 })
    expect(readVerificationProblem(refusal(400, "verification code expired or not found"), "verify"))
      .toEqual({ kind: "code", message: "验证码无效或已过期。请重新获取验证码后再试。", seconds: 0 })
  })

  it("says how long to wait, and never that a new code helps against too many attempts", () => {
    expect(readVerificationProblem(refusal(429, "too many verification emails requested", { "retry-after": "480" }), "send"))
      .toEqual({ kind: "wait", message: "发送太频繁，已收到的验证码仍然可以用", seconds: 480 })
    expect(readVerificationProblem(refusal(429, "too many verification attempts", { "retry-after": "3500" }), "verify"))
      .toEqual({ kind: "wait", message: "尝试次数太多，重新发送验证码也需要等待", seconds: 3500 })
    expect(readVerificationProblem(refusal(429, "too many verification emails requested"), "send").seconds).toBe(0)
  })

  it("puts the other refusals in words", () => {
    const message = (status: number, text: string) => readVerificationProblem(refusal(status, text), "send").message
    expect(message(503, "failed to send verification email")).toBe("邮件没有发出，请稍后再试")
    expect(message(422, "this mailbox does not accept our emails")).toBe("邮件发不到这个邮箱，请检查地址或换一个")
    expect(message(503, "captcha service unavailable")).toBe("人机验证暂时不可用，请稍后再试")
    expect(message(503, "verification service unavailable")).toBe("暂时无法确认账号，请稍后再试")
    expect(message(400, "captcha verify failed")).toBe("人机验证未通过。请重新完成验证后再试。")
    expect(readVerificationProblem(new Error(""), "send")).toEqual({ kind: "other", message: "暂时无法验证，请稍后再试", seconds: 0 })
  })
})

describe("the two requests", () => {
  const services = new FakeSessionServices()
  beforeEach(() => services.install())
  afterEach(() => services.restore())

  it("answer with the address and whether it is confirmed", async () => {
    services.api.set("/api/user/me/email-verification/send", account({ emailInfo: { email: "a@example.com", verified: false } }))
    services.api.set("/api/user/me/email-verification/verify", account({ emailInfo: { email: "a@example.com", verified: true } }))
    expect(await sendVerificationCode("token")).toEqual({ email: "a@example.com", verified: false })
    expect(await submitVerificationCode("12345678")).toEqual({ email: "a@example.com", verified: true })
  })

  it("hand a refusal to the page", async () => {
    services.api.set("/api/user/me/email-verification/verify", refused(400, "invalid verification code"))
    const error = await submitVerificationCode("12345678").catch((reason: unknown) => reason)
    expect(readVerificationProblem(error, "verify").kind).toBe("code")
  })
})
