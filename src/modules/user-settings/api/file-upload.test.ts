import { afterEach, beforeEach, describe, expect, it, jest } from "bun:test"
import { CanceledError, type AxiosProgressEvent, type InternalAxiosRequestConfig } from "axios"
import { createPinia, setActivePinia } from "pinia"
import { apiClient } from "@/core/http/call-api"
import { installStorageStubs } from "@/core/session/session-test-storage"
import { classifyTransportError } from "@/lib/error-utils"
import { useUserStore } from "@/shared/stores/user"
import { UPLOAD_ANSWER_MS, UPLOAD_STALL_MS, uploadManualData } from "./file-upload"

const originalAdapter = apiClient.defaults.adapter
let sent: InternalAxiosRequestConfig | undefined
let answer: () => void

function progress(loaded: number, total: number) {
  sent?.onUploadProgress?.({ loaded, total } as AxiosProgressEvent)
}

/** Lets the pending promise callbacks of the request run; the clock is a fake one. */
async function settle() {
  for (let turn = 0; turn < 20; turn += 1) await Promise.resolve()
}

beforeEach(() => {
  jest.useFakeTimers()
  installStorageStubs()
  setActivePinia(createPinia())
  useUserStore().userId = "1"
  sent = undefined
  apiClient.defaults.adapter = (config) => new Promise((resolve, reject) => {
    sent = config
    answer = () => resolve({ data: { status: 200, message: "ok", updatedData: null }, status: 200, statusText: "", headers: {}, config })
    ;(config.signal as AbortSignal).addEventListener("abort", () => reject(new CanceledError()))
  })
})

afterEach(() => {
  apiClient.defaults.adapter = originalAdapter
  jest.useRealTimers()
})

describe("uploadManualData", () => {
  it("keeps a slow upload alive as long as bytes are sent, and waits for the answer after the last one", async () => {
    const shown: number[] = []
    const upload = uploadManualData("jp", "123", "suite", new Blob(["data"]), (percent) => shown.push(percent))
    await settle()
    expect(sent?.timeout).toBe(0)
    for (const loaded of [25, 50, 75, 100]) {
      jest.advanceTimersByTime(UPLOAD_STALL_MS - 1)
      progress(loaded, 100)
    }
    jest.advanceTimersByTime(UPLOAD_ANSWER_MS - 1)
    answer()
    expect((await upload).status).toBe(200)
    expect(shown).toEqual([25, 50, 75, 100])
  })

  it("gives up as a timeout when nothing was sent for a while", async () => {
    const upload = uploadManualData("jp", "123", "suite", new Blob(["data"])).catch((error: unknown) => error)
    await settle()
    progress(25, 100)
    jest.advanceTimersByTime(UPLOAD_STALL_MS)
    expect(classifyTransportError(await upload)).toEqual({ kind: "timeout" })
  })
})
