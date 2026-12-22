import { installStorageStubs } from "@/core/session/session-test-storage"
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, jest, mock } from "bun:test"
import { createPinia, setActivePinia } from "pinia"
import { createMemoryHistory, createRouter, type Router } from "vue-router"
import { registerAccountData } from "@/core/session/account-data"
import { forgetKratosSessionState } from "@/core/session/assurance"
import {
  FakeSessionServices,
  WHOAMI_NONE,
  WHOAMI_SECOND_FACTOR,
  account,
  flushPromises,
  pendingReply,
  refused,
  whoamiActive,
} from "@/core/session/session-test-support"
import { translate } from "@/shared/i18n"
import { useUserStore } from "@/shared/stores/user"
import { apiClient, request } from "./call-api"
import { setupInterceptors } from "./interceptors"

interface ShownToast {
  title: string
  id?: string
  action?: { label: string; onClick: () => void }
}
let toasts: ShownToast[] = []
const showToast = (title: string, options: Omit<ShownToast, "title"> = {}) => void toasts.push({ title, ...options })
void mock.module("vue-sonner", () => ({
  toast: Object.assign(showToast, { error: showToast, success: showToast, info: showToast, warning: showToast, dismiss: () => undefined }),
}))

const page = { render: () => null }
let router: Router
let services: FakeSessionServices
let reloads: number
let cleared: number
let unregister: () => void

beforeAll(() => {
  // Test files share one HTTP client: an interceptor another file installed would answer as well.
  apiClient.interceptors.request.clear()
  apiClient.interceptors.response.clear()
  // The router is made anew for every test, the interceptors are not.
  setupInterceptors(new Proxy({} as Router, { get: (_, key) => Reflect.get(router, key) as unknown }))
})

afterAll(() => {
  apiClient.interceptors.request.clear()
  apiClient.interceptors.response.clear()
})

beforeEach(async () => {
  setActivePinia(createPinia())
  installStorageStubs()
  forgetKratosSessionState()
  toasts = []
  services = new FakeSessionServices()
  services.install()
  services.api.set("/api/tickets", refused(401, "unauthorized"))
  services.api.set("/api/news", refused(401, "unauthorized"))
  reloads = 0
  Object.defineProperty(globalThis, "window", {
    configurable: true,
    value: {
      sessionStorage,
      location: {
        href: "https://toolbox.example/tickets",
        origin: "https://toolbox.example",
        reload: () => {
          reloads += 1
        },
      },
    },
  })
  cleared = 0
  unregister = registerAccountData({
    clear: () => {
      cleared += 1
    },
  })
  router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: "/", component: page },
      { path: "/cards", component: page },
      { path: "/tickets", component: page, meta: { requiresAuth: true } },
      { path: "/admin/users", component: page, meta: { requiresAdmin: true } },
      { path: "/user/login", name: "user.login", component: page },
      { path: "/user/settings/mfa", name: "user.identityMfaSettings", component: page },
    ],
  })
  await router.push("/tickets?page=2")
  useUserStore().setUser({ userId: "user-1", name: "Haruki", role: "admin" })
  useUserStore().setSettingsSyncState("synced")
  useUserStore().setSessionStatus("signed-in")
})

afterEach(() => {
  unregister()
  services.restore()
  delete (globalThis as { window?: unknown }).window
})

const failing = (url: string, options = {}) => request(url, options).then(() => "ok", () => "failed")

describe("a 401 on an open page", () => {
  it("signs out once for requests refused together", async () => {
    expect(await Promise.all([failing("/api/tickets"), failing("/api/news"), failing("/api/tickets")]))
      .toEqual(["failed", "failed", "failed"])

    expect(services.count("whoami")).toBe(1)
    expect(toasts.map((shown) => shown.title)).toEqual([translate("core.auth.sessionExpiredTitle")])
    expect(router.currentRoute.value.name).toBe("user.login")
    expect(router.currentRoute.value.query).toEqual({ redirect: "/tickets?page=2", reason: "session-expired" })
    expect([useUserStore().sessionStatus, useUserStore().userId]).toEqual(["signed-out", null])
    expect(cleared).toBe(1)
  })

  it("asks for the second factor when the session came to owe one", async () => {
    services.whoami = WHOAMI_SECOND_FACTOR
    await failing("/api/tickets")
    expect(router.currentRoute.value.name).toBe("user.login")
    expect(router.currentRoute.value.query).toEqual({ aal: "aal2", redirect: "/tickets?page=2", reason: "second-factor-required" })
    // The session exists: nothing of the account is thrown away.
    expect([useUserStore().sessionStatus, useUserStore().userId, cleared]).toEqual(["signed-out", "user-1", 0])
  })

  it("changes nothing while Kratos still knows the same account", async () => {
    services.whoami = whoamiActive()
    services.me = account({ userId: "user-1" })
    await failing("/api/tickets")
    expect(router.currentRoute.value.fullPath).toBe("/tickets?page=2")
    expect([useUserStore().isLoggedIn, useUserStore().name, reloads]).toEqual([true, "Haruki", 0])
  })

  it("starts over when the session belongs to another account, and does so once", async () => {
    services.whoami = whoamiActive()
    services.me = account({ userId: "user-2" })
    await failing("/api/tickets")
    expect([reloads, useUserStore().userId]).toEqual([1, null])

    // The page came back with the old account again: do not go round in circles.
    useUserStore().setUser({ userId: "user-1" })
    useUserStore().setSessionStatus("signed-in")
    await failing("/api/tickets")
    expect(reloads).toBe(1)
  })

  it("rejects after a short wait while the backend does not say whose session it is", async () => {
    const me = pendingReply()
    services.whoami = whoamiActive()
    services.me = me.reply
    jest.useFakeTimers()
    try {
      let outcome = "waiting"
      void failing("/api/tickets").then((result) => {
        outcome = result
      })
      await flushPromises()
      expect([services.count("/api/user/me"), outcome]).toEqual([1, "waiting"])
      jest.advanceTimersByTime(3000)
      await flushPromises()
      expect([outcome, reloads]).toEqual(["failed", 0])
    } finally {
      jest.useRealTimers()
    }

    // The question is still open, and its answer is still followed.
    me.answer(account({ userId: "user-2" }))
    await flushPromises()
    expect([reloads, useUserStore().userId]).toEqual([1, null])
  })

  it("changes nothing when Kratos does not answer", async () => {
    services.whoami = "network-error"
    await failing("/api/tickets")
    expect([useUserStore().isLoggedIn, router.currentRoute.value.fullPath, cleared]).toEqual([true, "/tickets?page=2", 0])
  })

  it("asks nobody for a request that handles it itself, or before the session is known", async () => {
    await failing("/api/tickets", { skipAuthRedirect: true })
    useUserStore().setSessionStatus("checking")
    await failing("/api/tickets")
    expect(services.count("whoami")).toBe(0)
  })
})

describe("a 403", () => {
  it("ends the session of a banned account and leaves the reason readable", async () => {
    services.api.set("/api/tickets", refused(403, "Your account has been banned: spam"))
    await Promise.all([failing("/api/tickets"), failing("/api/tickets")])
    // Shown once: the second one takes the place of the first.
    expect(new Set(toasts.map((shown) => `${shown.id}:${shown.title}`)))
      .toEqual(new Set([`account-banned:${translate("core.auth.accountBannedTitle")}`]))
    expect(services.count("logout")).toBe(1)
    expect([useUserStore().sessionStatus, router.currentRoute.value.path, cleared]).toEqual(["signed-out", "/", 1])
  })

  it("leaves the session alone when the ban is about somebody else", async () => {
    services.api.set("/api/tickets", refused(403, "grantee user is banned"))
    await failing("/api/tickets")
    expect([useUserStore().isLoggedIn, services.count("logout-flow")]).toEqual([true, 0])
  })

  it("takes an admin to the second factor the backend asked for", async () => {
    await router.push("/admin/users")
    services.api.set("/api/admin/users", refused(403, "administrator access requires two-factor authentication"))
    services.whoami = WHOAMI_SECOND_FACTOR
    await Promise.all([failing("/api/admin/users"), failing("/api/admin/users")])
    expect(router.currentRoute.value.query).toEqual({ aal: "aal2", redirect: "/admin/users", reason: "second-factor-required" })
    expect(services.count("whoami")).toBe(1)

    await router.push("/admin/users")
    services.whoami = whoamiActive("aal1")
    await failing("/api/admin/users")
    expect(router.currentRoute.value.name).toBe("user.identityMfaSettings")
  })
})

describe("request()", () => {
  it("keeps its own retry count whatever the caller passes", async () => {
    services.api.set("/api/slow", refused(503, "try later"))
    // Not part of the options any more; a caller could still smuggle them in.
    const smuggled = { retryAttempt: 9, retryMax: 0, url: "/api/other" }
    expect(await failing("/api/slow", smuggled)).toBe("failed")
    expect(services.count("/api/slow")).toBe(2)
    expect(services.count("/api/other")).toBe(0)
  })

  it("does not repeat a refusal before the time it names", async () => {
    const busy = refused(503, "game data reads are busy")
    services.api.set("/api/short", { ...busy, headers: { "retry-after": "1" } })
    jest.useFakeTimers()
    try {
      const done = failing("/api/short")
      await flushPromises()
      jest.advanceTimersByTime(999)
      await flushPromises()
      expect(services.count("/api/short")).toBe(1)
      jest.advanceTimersByTime(1)
      expect(await done).toBe("failed")
      expect(services.count("/api/short")).toBe(2)
    } finally {
      jest.useRealTimers()
    }

    // A longer wait is the person's decision, and the refusal is reported at once.
    services.api.set("/api/long", refused(503, "too many large uploads are being processed, please try again later"))
    toasts = []
    expect(await failing("/api/long", { skipErrorToast: false })).toBe("failed")
    expect(services.count("/api/long")).toBe(1)
    expect(toasts.map((shown) => shown.title)).toEqual([translate("core.auth.apiRequestFailedTitle")])
  })
})

it("knows no session as the default of the test services", () => {
  expect(new FakeSessionServices().whoami).toBe(WHOAMI_NONE)
})
