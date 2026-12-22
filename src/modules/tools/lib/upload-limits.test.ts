import { beforeAll, describe, expect, test } from "bun:test"
import { AxiosError, AxiosHeaders, type AxiosResponse, type InternalAxiosRequestConfig } from "axios"
import { i18n, setI18nLocale } from "@/shared/i18n"
import zhCNCore from "@/shared/i18n/messages/zh-CN/zh-CN-core"
import zhCNTools from "@/shared/i18n/messages/zh-CN/zh-CN-tools"
import { MAX_UPLOAD_MIB, describeOversizedUpload, describeUploadFailure, isOversizedRefusal } from "./upload-limits"

const MIB = 1024 * 1024
/** The size is all these functions read. */
const fileOf = (size: number) => ({ size }) as Blob

function failure(status?: number, data?: unknown): AxiosError {
  const config = { headers: new AxiosHeaders() } as InternalAxiosRequestConfig
  if (status === undefined) return new AxiosError("Network Error", AxiosError.ERR_NETWORK, config)
  const response = { status, statusText: "", headers: {}, config, data } as AxiosResponse
  return new AxiosError("refused", AxiosError.ERR_BAD_RESPONSE, config, null, response)
}

beforeAll(async () => {
  i18n.global.mergeLocaleMessage("zh-CN", zhCNCore)
  i18n.global.mergeLocaleMessage("zh-CN", zhCNTools)
  await setI18nLocale("zh-CN")
})

test("only a file over the limit is refused before it is sent", () => {
  expect(describeOversizedUpload(fileOf(MAX_UPLOAD_MIB * MIB))).toBe("")
  expect(describeOversizedUpload(fileOf(MAX_UPLOAD_MIB * MIB + 1))).toContain("64 MB")
})

describe("describeUploadFailure", () => {
  const cutOff = zhCNTools.tools.uploadData.toast.largeUploadCutOff.replace("{size}", "20")

  test("names the size when the server refused it", () => {
    for (const refusal of [failure(413, { status: 413, message: "upload is too large" }), failure(413, "Request body is too large")]) {
      expect(isOversizedRefusal(refusal)).toBe(true)
      expect(describeUploadFailure(refusal, fileOf(20 * MIB))).toBe(zhCNCore.backendMessages.uploadTooLarge)
    }
  })

  test("considers the size when a large upload was cut off", () => {
    expect(describeUploadFailure(failure(), fileOf(20 * MIB))).toBe(cutOff)
    expect(describeUploadFailure(failure(502, "<html>Bad Gateway</html>"), fileOf(20 * MIB))).toBe(cutOff)
    // A small file was not cut off for its size.
    expect(describeUploadFailure(failure(), fileOf(MIB))).toBe(zhCNCore.core.errors.network)
    expect(isOversizedRefusal(failure())).toBe(false)
  })

  test("leaves every other refusal its own words", () => {
    const busy = failure(503, { status: 503, message: "too many large uploads are being processed, please try again later" })
    expect(describeUploadFailure(busy, fileOf(20 * MIB))).toBe(zhCNCore.backendMessages.uploadsBusy.replace("{wait}", "10 秒"))
    expect(describeUploadFailure(failure(403, { status: 403, message: "account owner is banned" }), fileOf(MIB))).toBe(zhCNCore.backendMessages.uploadOwnerBanned)
  })
})
