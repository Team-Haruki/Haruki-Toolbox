import { afterAll, beforeAll, describe, expect, it } from "bun:test"
import type { InternalAxiosRequestConfig } from "axios"

function installStorageStub(name: "localStorage" | "sessionStorage") {
  const store = new Map<string, string>()
  Object.defineProperty(globalThis, name, {
    configurable: true,
    value: {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => store.set(key, value),
      removeItem: (key: string) => store.delete(key),
      clear: () => store.clear(),
    },
  })
}

let originalAdapter: InternalAxiosRequestConfig["adapter"]

beforeAll(async () => {
  installStorageStub("localStorage")
  installStorageStub("sessionStorage")
  const { apiClient } = await import("@/core/http/call-api")
  originalAdapter = apiClient.defaults.adapter
})

// Test files share one process: leave the HTTP client as found.
afterAll(async () => {
  const { apiClient } = await import("@/core/http/call-api")
  apiClient.defaults.adapter = originalAdapter
})

const LIST = "/api/admin/users/42/authorized-social-platforms"
const ACCOUNT = { platform: "qq", userId: "10001", comment: "" } as const

async function serve(platformIds: number[], created = true) {
  const { apiClient } = await import("@/core/http/call-api")
  const calls: string[] = []
  apiClient.defaults.adapter = async (config) => {
    const method = config.method?.toUpperCase()
    calls.push(`${method} ${config.url}`)
    const updatedData = method === "GET"
      ? { userId: "42", total: platformIds.length, items: platformIds.map((platformId) => ({ platformId, platform: "qq", userId: `u${platformId}`, comment: "" })) }
      : { userId: "42", platformId: 0, created }
    return { data: { status: 200, message: "ok", updatedData }, status: 200, statusText: "OK", headers: {}, config }
  }
  return calls
}

describe("createAuthorizedSocialPlatform", () => {
  // The PUT also updates an existing entry, so the slot has to come from a
  // list read just before it, not from what the page loaded earlier.
  it("reads the list first and writes to a slot nobody uses", async () => {
    const calls = await serve([1, 2, 5])
    const { createAuthorizedSocialPlatform } = await import("./authorized-social")
    expect(await createAuthorizedSocialPlatform("42", ACCOUNT)).toEqual({ created: true })
    expect(calls).toEqual([`GET ${LIST}`, `PUT ${LIST}/3`])
  })

  it("writes nothing when every slot is used", async () => {
    const calls = await serve(Array.from({ length: 128 }, (_, index) => index + 1))
    const { createAuthorizedSocialPlatform } = await import("./authorized-social")
    await expect(createAuthorizedSocialPlatform("42", ACCOUNT)).rejects.toThrow()
    expect(calls).toEqual([`GET ${LIST}`])
  })

  it("reports an entry that took the slot in between", async () => {
    await serve([], false)
    const { createAuthorizedSocialPlatform } = await import("./authorized-social")
    expect(await createAuthorizedSocialPlatform("42", ACCOUNT)).toEqual({ created: false })
  })
})
