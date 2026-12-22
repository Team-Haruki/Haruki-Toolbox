import { beforeAll, describe, expect, it } from "bun:test"
import { AxiosError, type InternalAxiosRequestConfig } from "axios"
import { i18n, setI18nLocale } from "@/shared/i18n"
import zhCNCore from "@/shared/i18n/messages/zh-CN/zh-CN-core"
import { describeTicketSendError } from "./send-error"

function refusal(status: number, message: string, headers: Record<string, string> = {}) {
  const config = {} as InternalAxiosRequestConfig
  return new AxiosError("refused", "ERR", config, {}, { data: { status, message }, status, statusText: "", headers, config })
}

beforeAll(async () => {
  i18n.global.mergeLocaleMessage("zh-CN", zhCNCore)
  await setI18nLocale("zh-CN")
})

describe("describeTicketSendError", () => {
  it("names the ten minutes the page cannot read, and a wait it can", () => {
    expect(describeTicketSendError(refusal(429, "Too Many Requests"), "fallback")).toBe("操作太频繁，请在 10 分钟后重试")
    expect(describeTicketSendError(refusal(429, "Too Many Requests", { "retry-after": "30" }), "fallback")).toBe("操作太频繁，请在 30 秒后重试")
  })

  it("leaves other refusals to the general texts", () => {
    expect(describeTicketSendError(refusal(400, "ticket is closed"), "fallback")).toBe(zhCNCore.backendMessages.ticketClosed)
    expect(describeTicketSendError(new Error(""), "fallback")).toBe("fallback")
  })
})
