import { installStorageStubs } from "./session-test-storage"
import { afterEach, beforeEach, describe, expect, it, jest } from "bun:test"
import { createPinia, setActivePinia } from "pinia"
import { useUserStore } from "@/shared/stores/user"
import { registerAccountData } from "./account-data"
import { forgetKratosSessionState } from "./assurance"
import { bootstrapSession, loadAccount, syncAccount, waitForSession } from "./bootstrap"
import { endSession } from "./end-session"
import {
  FakeSessionServices,
  WHOAMI_SECOND_FACTOR,
  account,
  flushPromises,
  pendingReply,
  refused,
  whoamiActive,
} from "./session-test-support"

const CACHED = {
  userId: "user-1",
  kratosIdentityId: "identity-1",
  name: "Cached",
  gameAccountBindings: [{ server: "jp" as const, userId: "7", verified: true }],
}

const unverified = {
  traits: { email: "new@example.com" },
  verifiable_addresses: [{ value: "new@example.com", verified: false }],
}

let services: FakeSessionServices
let accountData: { cleared: number; kept: string[] }
let unregister: () => void

beforeEach(() => {
  jest.useFakeTimers()
  installStorageStubs()
  setActivePinia(createPinia())
  forgetKratosSessionState()
  services = new FakeSessionServices()
  services.install()
  accountData = { cleared: 0, kept: [] }
  unregister = registerAccountData({
    clear: () => {
      accountData.cleared += 1
    },
    keepOnly: (userId) => {
      accountData.kept.push(userId)
    },
  })
})

afterEach(() => {
  unregister()
  services.restore()
  jest.useRealTimers()
})

/** Runs the bootstrap past the request layer's own retry delay. */
async function runBootstrap() {
  const done = bootstrapSession()
  await flushPromises()
  jest.advanceTimersByTime(200)
  await flushPromises()
  return done
}

describe("bootstrapSession", () => {
  it("takes the backend's record without asking Kratos", async () => {
    services.me = account({ userId: "user-1", name: "Haruki", role: "admin" })
    const done = bootstrapSession()
    expect(useUserStore().sessionStatus).toBe("checking")
    await done

    const store = useUserStore()
    expect([store.sessionStatus, store.settingsSyncState, store.name, store.isAdmin]).toEqual(["signed-in", "synced", "Haruki", true])
    expect(services.calls).toEqual(["/api/user/me"])
  })

  it("replaces what was cached, fields the record leaves out included", async () => {
    const store = useUserStore()
    store.setUser({ ...CACHED, iosUploadCode: "old-code" })
    services.me = account({ userId: "user-1", name: "Haruki" })
    await bootstrapSession()
    expect([store.iosUploadCode, store.gameAccountBindings]).toEqual([null, null])
  })

  it("signs out and deletes the account's data when Kratos has no session", async () => {
    const store = useUserStore()
    store.setUser(CACHED)
    await bootstrapSession()
    expect([store.sessionStatus, store.userId, store.gameAccountBindings]).toEqual(["signed-out", null, null])
    expect(accountData.cleared).toBe(1)
  })

  it("keeps the cached account while the backend fails and Kratos knows the session", async () => {
    const store = useUserStore()
    store.setUser(CACHED)
    services.me = "network-error"
    services.whoami = whoamiActive()
    await runBootstrap()
    expect([store.sessionStatus, store.settingsSyncState, store.userId]).toEqual(["signed-in", "loading", "user-1"])
    expect(store.gameAccountBindings).toHaveLength(1)
    expect(accountData.cleared).toBe(0)
  })

  it("marks an address whose account is not linked, until the backend has a record", async () => {
    const store = useUserStore()
    services.me = refused(403, "an account with this email address exists but is not linked to this sign-in, please contact an administrator")
    services.whoami = whoamiActive()
    await runBootstrap()
    // "failed", not "loading": App.vue would ask the backend once more.
    expect([store.sessionStatus, store.settingsSyncState, store.isEmailUnlinked]).toEqual(["signed-in", "failed", true])

    services.me = account({ userId: "user-1", name: "Haruki" })
    await syncAccount()
    expect([store.settingsSyncState, store.isEmailUnlinked]).toEqual(["synced", false])

    services.me = refused(403, "forbidden")
    await syncAccount().catch(() => undefined)
    expect(store.isEmailUnlinked).toBe(false)
  })

  it("knows a first sign-in whose address is not confirmed, until there is an account", async () => {
    const store = useUserStore()
    services.me = refused(401, "invalid user session")
    services.whoami = whoamiActive("aal1", unverified)
    await runBootstrap()
    expect([store.sessionStatus, store.settingsSyncState, store.isVerificationRequired]).toEqual(["signed-in", "failed", true])
    expect(store.emailInfo).toEqual({ email: "new@example.com", verified: false })

    services.me = account({ userId: "user-1", name: "New" })
    await syncAccount()
    expect([store.settingsSyncState, store.isVerificationRequired]).toEqual(["synced", false])
  })

  it("learns it later when the backend answers after Kratos", async () => {
    const store = useUserStore()
    const late = pendingReply()
    services.me = late.reply
    services.whoami = whoamiActive("aal1", unverified)
    const done = bootstrapSession()
    for (let elapsed = 0; elapsed < 3000; elapsed += 100) {
      await flushPromises()
      jest.advanceTimersByTime(100)
    }
    await done
    expect([store.sessionStatus, store.isVerificationRequired]).toEqual(["signed-in", false])
    late.answer(refused(401, "invalid user session"))
    await flushPromises()
    expect(store.isVerificationRequired).toBe(true)
  })

  it("does not take other sessions for a first sign-in", async () => {
    const store = useUserStore()
    // The address of an account that exists was changed.
    services.me = account({ userId: "user-1", name: "Old", emailInfo: { email: "new@example.com", verified: false } })
    services.whoami = whoamiActive("aal1", unverified)
    await runBootstrap()
    expect([store.settingsSyncState, store.isVerificationRequired]).toEqual(["synced", false])

    // Refused for another reason, and refused although the address is confirmed.
    await endSession("unconfirmed")
    services.me = refused(503, "unavailable")
    await runBootstrap()
    expect(store.isVerificationRequired).toBe(false)

    await endSession("unconfirmed")
    services.me = refused(401, "invalid user session")
    services.whoami = whoamiActive("aal1", { traits: { email: "me@example.com" }, verifiable_addresses: [{ value: "me@example.com", verified: true }] })
    await runBootstrap()
    expect([store.sessionStatus, store.isVerificationRequired]).toEqual(["signed-in", false])
  })

  it("does not mix a cached account with the one Kratos knows", async () => {
    const store = useUserStore()
    store.setUser({ ...CACHED, role: "admin" })
    services.me = "network-error"
    services.whoami = whoamiActive("aal1", { id: "identity-2", traits: { email: "other@example.com", name: "Other" } })
    await runBootstrap()
    expect([store.sessionStatus, store.userId, store.name, store.role, store.gameAccountBindings])
      .toEqual(["signed-in", null, "Other", "user", null])
  })

  it("compares the e-mail address when nothing better is known", async () => {
    const store = useUserStore()
    store.setUser({ userId: "user-1", name: "Cached", emailInfo: { email: "Me@example.com", verified: true } })
    services.me = "network-error"
    services.whoami = whoamiActive("aal1", { traits: { email: "me@example.com" } })
    await runBootstrap()
    expect([store.userId, store.kratosIdentityId]).toEqual(["user-1", "identity-1"])
  })

  it("treats a session that owes its second factor as signed out and keeps the cache", async () => {
    const store = useUserStore()
    store.setUser(CACHED)
    services.whoami = WHOAMI_SECOND_FACTOR
    await bootstrapSession()
    expect([store.sessionStatus, store.userId]).toEqual(["signed-out", "user-1"])
    expect(accountData.cleared).toBe(0)
  })

  it("says it does not know when nobody answers", async () => {
    const store = useUserStore()
    store.setUser(CACHED)
    services.me = "network-error"
    services.whoami = "network-error"
    await runBootstrap()
    expect([store.sessionStatus, store.userId]).toEqual(["unknown", "user-1"])
    expect(accountData.cleared).toBe(0)
  })

  it("asks Kratos once the backend is slow, and still takes the record when it arrives", async () => {
    const store = useUserStore()
    const me = pendingReply()
    services.me = me.reply
    services.whoami = whoamiActive()
    const done = bootstrapSession()
    await flushPromises()
    expect(services.count("whoami")).toBe(0)

    jest.advanceTimersByTime(1500)
    await done
    expect([store.sessionStatus, store.settingsSyncState]).toEqual(["signed-in", "loading"])

    me.answer(account({ userId: "user-1", role: "super_admin" }))
    await flushPromises()
    expect([store.settingsSyncState, store.isSuperAdmin]).toEqual(["synced", true])
  })

  it("does not bring back an account that signed out while its record was on the way", async () => {
    const store = useUserStore()
    const me = pendingReply()
    services.me = me.reply
    services.whoami = whoamiActive()
    void bootstrapSession()
    jest.advanceTimersByTime(1500)
    await flushPromises()
    expect(store.isLoggedIn).toBe(true)

    await endSession("sign-out")
    me.answer(account({ userId: "user-1" }))
    await flushPromises()
    expect([store.sessionStatus, store.userId]).toEqual(["signed-out", null])
  })
})

describe("waitForSession", () => {
  it("gives up after the cap while nobody answers", async () => {
    services.me = pendingReply().reply
    services.whoami = pendingReply().reply
    void bootstrapSession()
    let waited = false
    const waiting = waitForSession().then(() => {
      waited = true
    })
    jest.advanceTimersByTime(3999)
    await flushPromises()
    expect(waited).toBe(false)
    jest.advanceTimersByTime(1)
    await waiting
    expect(useUserStore().sessionStatus).toBe("checking")

    // Leave no attempt behind for the next test.
    await endSession("unconfirmed")
  })

  it("asks again when the last attempt had no answer, and not when it had", async () => {
    const store = useUserStore()
    store.setSessionStatus("unknown")
    services.me = account({ userId: "user-1" })
    await waitForSession()
    expect(store.sessionStatus).toBe("signed-in")
    await waitForSession()
    expect(services.count("/api/user/me")).toBe(1)
  })
})

describe("the account's record", () => {
  it("is requested once for callers that ask together", async () => {
    services.me = account({ userId: "user-1" })
    const [first, second] = await Promise.all([loadAccount(), loadAccount()])
    expect(second).toBe(first)
    expect(services.count("/api/user/me")).toBe(1)
    await loadAccount()
    expect(services.count("/api/user/me")).toBe(2)
  })

  it("rejects when the backend refuses it or sends none", async () => {
    services.me = refused(401, "unauthorized")
    await expect(syncAccount()).rejects.toThrow()
    services.me = { status: 200, body: { status: 200, message: "ok" } }
    await expect(syncAccount()).rejects.toThrow()
    expect(useUserStore().sessionStatus).toBe("unknown")
  })
})
