import { afterAll, beforeAll, describe, expect, it } from "bun:test"
import { AxiosError, type InternalAxiosRequestConfig } from "axios"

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

async function respondWith(updatedData: unknown, message = "ok") {
  const { apiClient } = await import("@/core/http/call-api")
  apiClient.defaults.adapter = async (config) => ({
    data: { status: 200, message, updatedData },
    status: 200,
    statusText: "OK",
    headers: {},
    config,
  })
}

describe("admin user api", () => {
  it("sends the administrator's explicit deletion confirmation", async () => {
    const { apiClient } = await import("@/core/http/call-api")
    let sent: unknown
    apiClient.defaults.adapter = async (config) => {
      sent = typeof config.data === "string" ? JSON.parse(config.data) : config.data
      expect(config.url).toBe("/api/admin/users/target/permanent")
      return { data: { status: 200, message: "deleted", updatedData: { userId: "target", deleted: true } }, status: 200, statusText: "OK", headers: {}, config }
    }
    const { deleteUser } = await import("./user")
    await deleteUser("target", "typed-confirmation")
    expect(sent).toEqual({ confirmUserId: "typed-confirmation" })
  })

  it("does not report a ban response as permanent deletion", async () => {
    await respondWith({ userId: "target", banned: true })
    const { deleteUser } = await import("./user")
    await expect(deleteUser("target", "target")).rejects.toThrow()
  })

  it("flags soft-deleted users in the list", async () => {
    await respondWith({
      page: 1,
      pageSize: 20,
      total: 2,
      totalPages: 1,
      hasMore: false,
      items: [
        { userId: "1", name: "a", role: "user", banned: true, banReason: "[soft_deleted] requested" },
        { userId: "2", name: "b", role: "user", banned: true, banReason: "spam" },
      ],
    })

    const { getUsers } = await import("./user")
    const users = await getUsers()
    expect(users.items.map((user) => user.deleted)).toEqual([true, false])
  })

  it("flags a soft-deleted user in the detail", async () => {
    await respondWith({
      userData: { userId: "1", name: "a", role: "user" },
      banned: true,
      banReason: "[soft_deleted]",
    })

    const { getUserDetail } = await import("./user")
    expect((await getUserDetail("1")).deleted).toBe(true)
  })

  it("returns who a batch left out instead of a bare success", async () => {
    const failure = { userId: "2", success: false, code: "operation_failed", message: "failed to force logout user" }
    await respondWith({ action: "force_logout", total: 2, success: 1, failed: 1, results: [{ userId: "1", success: true }, failure] })
    const { batchForceLogout } = await import("./user")
    expect(await batchForceLogout({ userIds: ["1", "2"] })).toEqual({ succeeded: 1, failed: [failure], incomplete: [] })
  })

  it("hands on what a reset, a logout and a ban could not finish", async () => {
    const { banUser, forceLogout, resetPassword } = await import("./user")
    await respondWith({ userId: "1", forceLogout: true, temporaryPassword: "0123456789abcdef", clearedSessions: false })
    expect(await resetPassword("1")).toMatchObject({ temporaryPassword: "0123456789abcdef", clearedSessions: false })
    await respondWith({ userId: "1", clearedSessions: false })
    expect((await forceLogout("1")).clearedSessions).toBe(false)
    await respondWith({ userId: "1", role: "user", banned: true, clearedSessions: true, revokedOAuthTokens: false })
    expect((await banUser("1")).revokedOAuthTokens).toBe(false)
  })

  it("says that all authorizations are to be revoked", async () => {
    const { apiClient } = await import("@/core/http/call-api")
    const { revokeUserOAuth } = await import("./oauth")
    const sent: unknown[] = []
    apiClient.defaults.adapter = async (config) => {
      sent.push(`${config.method} ${config.url} ${String(config.data)}`)
      return { data: { status: 200, message: "ok", updatedData: {} }, status: 200, statusText: "OK", headers: {}, config }
    }
    await revokeUserOAuth("1")
    expect(sent).toEqual(['post /api/admin/users/1/revoke-oauth {"revokeAll":true}'])
  })

  it("reads from the message that an e-mail change left the sessions alone", async () => {
    const { updateUserEmail } = await import("./user")
    const data = { userId: "1", email: "new@example.test", verified: false }
    await respondWith(data, "user email updated")
    expect(await updateUserEmail("1", "new@example.test")).toEqual({ clearedSessions: true, changeUnconfirmed: false, remainingSignInMethods: undefined })
    await respondWith(data, "user email updated, but failed to clear user sessions")
    expect(await updateUserEmail("1", "new@example.test")).toEqual({ clearedSessions: false, changeUnconfirmed: false, remainingSignInMethods: undefined })
    await respondWith({ ...data, changeUnconfirmed: true, remainingSignInMethods: ["password"] }, "user email updated")
    expect(await updateUserEmail("1", "new@example.test")).toEqual({ clearedSessions: true, changeUnconfirmed: true, remainingSignInMethods: ["password"] })
  })
})

describe("re-authentication", () => {
  // The backend may ask for the admin's password on any admin route; the two
  // here are the ones that hand over or destroy an account.
  it("asks for the password and repeats an e-mail change and a permanent deletion", async () => {
    const { apiClient } = await import("@/core/http/call-api")
    const { registerAdminReauthPrompt } = await import("@/core/http/admin-reauth")
    const { deleteUser, updateUserEmail } = await import("./user")
    let prompts = 0
    let sent: string[] = []
    const unregister = registerAdminReauthPrompt(async () => {
      prompts += 1
      return true
    })
    apiClient.defaults.adapter = async (config) => {
      sent.push(`${config.method?.toUpperCase()} ${config.url} ${String(config.data)}`)
      const granted = sent.length > 1
      const response = {
        data: granted
          ? { status: 200, message: "ok", updatedData: { userId: "1", deleted: true } }
          : { status: 403, message: "reauthentication required" },
        status: granted ? 200 : 403,
        statusText: "",
        headers: {},
        config,
      }
      if (!granted) throw new AxiosError("403", "ERR_BAD_REQUEST", config, {}, response)
      return response
    }
    try {
      await updateUserEmail("1", "new@example.test")
      expect(sent).toEqual(Array(2).fill('PUT /api/admin/users/1/email {"email":"new@example.test"}'))
      sent = []
      await deleteUser("1", "1")
      expect(sent).toEqual(Array(2).fill('DELETE /api/admin/users/1/permanent {"confirmUserId":"1"}'))
      expect(prompts).toBe(2)
    } finally {
      unregister()
    }
  })
})
