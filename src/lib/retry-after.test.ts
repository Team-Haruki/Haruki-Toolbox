import { beforeAll, describe, expect, test } from "bun:test"
import { AxiosError, AxiosHeaders, type AxiosResponse, type InternalAxiosRequestConfig } from "axios"
import { i18n, setI18nLocale } from "@/shared/i18n"
import zhCNCore from "@/shared/i18n/messages/zh-CN/zh-CN-core"
import { formatWait, readRetryAfter } from "./retry-after"

function refusal(status: number, data: unknown, headers: Record<string, string> = {}): AxiosError {
  const config = { headers: new AxiosHeaders() } as InternalAxiosRequestConfig
  const response = { status, statusText: "", headers, config, data } as AxiosResponse
  return new AxiosError("refused", "ERR_BAD_REQUEST", config, null, response)
}

beforeAll(async () => {
  i18n.global.mergeLocaleMessage("zh-CN", zhCNCore)
  await setI18nLocale("zh-CN")
})

describe("readRetryAfter", () => {
  test("reads the header in seconds", () => {
    const busy = { status: 503, message: "game data reads are busy" }
    expect(readRetryAfter(refusal(503, busy, { "retry-after": "1" }))).toBe(1)
    expect(readRetryAfter(refusal(429, "Too Many Requests", { "retry-after": "1.2" }))).toBe(2)
    expect(readRetryAfter(refusal(429, null, { "retry-after": "0" }))).toBeNull()
    expect(readRetryAfter(refusal(429, null, { "retry-after": "soon" }))).toBeNull()
  })

  test("finds the wait in the body when the gateway hides the header", () => {
    // Device endpoints, bot registration and mail limits, large uploads.
    expect(readRetryAfter(refusal(429, { status: 429, message: "too many requests, retry later", updatedData: { code: "rate_limited", retryAfter: 42 } }))).toBe(42)
    expect(readRetryAfter(refusal(429, { status: 429, message: "too many verification emails sent by this user (retry after 1740s)" }))).toBe(1740)
    expect(readRetryAfter(refusal(503, { status: 503, message: "too many large uploads are being processed, please try again later" }))).toBe(10)
  })

  test("knows how long a limit lasts at most when only the hidden header says it", () => {
    const wait = (message: string) => readRetryAfter(refusal(429, { status: 429, message }))
    expect(wait("too many playlist requests")).toBe(60)
    expect(wait("too many verification emails sent by this user")).toBe(600)
    expect(wait("too many verification emails sent to this address")).toBe(600)
    expect(wait("too many requests from this IP")).toBe(600)
    expect(wait("too many verification attempts")).toBe(600)
    // The remaining time is better where the backend tells it.
    expect(wait("too many requests from this IP (retry after 90s)")).toBe(90)
  })

  test("prefers the header, and says nothing when nobody does", () => {
    expect(readRetryAfter(refusal(429, { message: "too many requests from this IP (retry after 90s)" }, { "retry-after": "30" }))).toBe(30)
    expect(readRetryAfter(refusal(429, { status: 429, message: "too many requests" }))).toBeNull()
    expect(readRetryAfter(refusal(502, "<html>Bad Gateway</html>"))).toBeNull()
    expect(readRetryAfter(new AxiosError("Network Error", "ERR_NETWORK"))).toBeNull()
    expect(readRetryAfter(new Error("offline"))).toBeNull()
  })
})

test("formatWait picks a unit and never rounds down", () => {
  expect(formatWait(48)).toBe("48 秒")
  expect(formatWait(119)).toBe("119 秒")
  expect(formatWait(121)).toBe("3 分钟")
  expect(formatWait(600)).toBe("10 分钟")
  expect(formatWait(7201)).toBe("3 小时")
})
