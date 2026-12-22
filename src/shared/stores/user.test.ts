import { beforeEach, describe, expect, it } from "bun:test"
import { createPinia, setActivePinia } from "pinia"
import type { UserSessionStatus } from "./user"

const storage = {
  length: 0,
  clear: () => undefined,
  getItem: () => null,
  key: () => null,
  removeItem: () => undefined,
  setItem: () => undefined,
}

Object.defineProperty(globalThis, "localStorage", { value: storage, configurable: true })
Object.defineProperty(globalThis, "sessionStorage", { value: storage, configurable: true })

const { useUserStore } = await import("./user")

describe("user store", () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it("updates only the user fields included in a partial payload", () => {
    const store = useUserStore()
    store.setUser({ name: "Haruki", userId: "42", role: "admin" })
    store.setUser({ avatarPath: "/avatar.png" })

    expect(store.name).toBe("Haruki")
    expect(store.userId).toBe("42")
    expect(store.role).toBe("admin")
    expect(store.avatarPath).toBe("/avatar.png")
  })

  it("empties what a complete record leaves out", () => {
    const store = useUserStore()
    store.setUser({
      userId: "42",
      kratosIdentityId: "identity-1",
      role: "admin",
      iosUploadCode: "old-code",
      socialPlatformInfo: { platform: "qq", userId: "1", verified: true },
      gameAccountBindings: [{ server: "jp", userId: "7", verified: true }],
    })
    store.replaceUser({ userId: "42", name: "Haruki" })

    expect(store.name).toBe("Haruki")
    expect(store.role).toBe("user")
    expect(store.iosUploadCode).toBeNull()
    expect(store.socialPlatformInfo).toBeNull()
    expect(store.gameAccountBindings).toBeNull()
    // Only Kratos reports it, so the record cannot take it away.
    expect(store.kratosIdentityId).toBe("identity-1")
  })

  it("does not carry the Kratos identity over to another account", () => {
    const store = useUserStore()
    store.setUser({ userId: "42", kratosIdentityId: "identity-1" })
    store.replaceUser({ userId: "43" })
    expect(store.kratosIdentityId).toBeNull()
  })

  it("gives out the account and its game accounts once it is the one that is signed in, or when nobody can say", () => {
    const store = useUserStore()
    const bindings = [{ server: "jp" as const, userId: "7", verified: true }]
    store.setUser({ userId: "42", gameAccountBindings: bindings })
    const usable = (status: UserSessionStatus) => {
      store.setSessionStatus(status)
      expect(store.activeGameAccountBindings).toEqual(store.activeUserId ? bindings : null)
      return store.activeUserId
    }
    expect(store.activeUserId).toBeNull()
    expect((["checking", "signed-in", "signed-out", "checking"] as const).map(usable)).toEqual([null, "42", null, null])
    // What was in use without an answer stays while the question is asked again.
    expect((["unknown", "checking", "signed-in"] as const).map(usable)).toEqual(["42", "42", "42"])

    store.clearUser()
    store.setSessionStatus("checking")
    expect([store.activeUserId, store.activeGameAccountBindings]).toEqual([null, null])
  })

  it("is neither signed in nor signed out until the session is known", () => {
    const store = useUserStore()
    store.setUser({ userId: "42" })
    store.setSessionStatus("checking")
    expect([store.isLoggedIn, store.isSessionPending, store.isAccountPending]).toEqual([false, true, true])

    store.setSessionStatus("signed-in")
    store.setSettingsSyncState("loading")
    expect([store.isLoggedIn, store.isSessionPending, store.isAccountPending]).toEqual([true, false, true])

    store.setSettingsSyncState("synced")
    expect(store.isAccountPending).toBe(false)

    store.clearUser()
    expect([store.isLoggedIn, store.sessionStatus, store.userId, store.settingsSyncState])
      .toEqual([false, "signed-out", null, "idle"])
  })
})
