import { installStorageStubs } from "@/core/session/session-test-storage"
import { afterEach, beforeEach, describe, expect, it, jest, mock } from "bun:test"
import { createPinia, setActivePinia } from "pinia"
import { createMemoryHistory, createRouter, type Router } from "vue-router"
import { forgetKratosSessionState } from "@/core/session/assurance"
import { bootstrapSession } from "@/core/session/bootstrap"
import { endSession } from "@/core/session/end-session"
import {
  FakeSessionServices,
  WHOAMI_SECOND_FACTOR,
  account,
  flushPromises,
  pendingReply,
  whoamiActive,
} from "@/core/session/session-test-support"
import { useUserStore } from "@/shared/stores/user"
import { setupRouteGuards } from "./guards"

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

beforeEach(() => {
  jest.useFakeTimers()
  setActivePinia(createPinia())
  installStorageStubs()
  forgetKratosSessionState()
  toasts = []
  services = new FakeSessionServices()
  services.install()
  router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: "/", component: page },
      { path: "/cards", component: page },
      { path: "/tickets", component: page, meta: { requiresAuth: true } },
      { path: "/oauth2/login", component: page, meta: { waitsForSession: true } },
      { path: "/user/login", name: "user.login", component: page, meta: { guestOnly: true } },
      { path: "/user/settings/mfa", name: "user.identityMfaSettings", component: page, meta: { requiresAuth: true } },
      {
        path: "/admin",
        component: page,
        meta: { requiresAdmin: true },
        children: [
          { path: "dashboard", component: page },
          { path: "users", component: page },
          { path: "config", component: page, meta: { requiresSuperAdmin: true } },
        ],
      },
    ],
  })
  setupRouteGuards(router)
})

afterEach(async () => {
  // Leaves no attempt behind for the next test.
  await endSession("unconfirmed")
  services.restore()
  jest.useRealTimers()
})

/** Where the navigation is once promises had their turn; the first one is still open at "". */
async function open(path: string, elapsedMs = 0) {
  const done = router.push(path)
  await pass(elapsedMs)
  return done
}

async function pass(elapsedMs: number) {
  for (let elapsed = 0; elapsed < elapsedMs; elapsed += 100) {
    await flushPromises()
    jest.advanceTimersByTime(100)
  }
  await flushPromises()
}

const at = () => router.currentRoute.value.fullPath
const answeredNever = () => pendingReply().reply

function sessionHangs() {
  services.me = answeredNever()
  services.whoami = answeredNever()
}

describe("public pages", () => {
  it("open without waiting for the session", async () => {
    sessionHangs()
    void bootstrapSession()
    await open("/cards")
    expect(at()).toBe("/cards")
    expect(useUserStore().isSessionPending).toBe(true)
  })
})

describe("a page that needs a session", () => {
  it("waits for the answer and opens for a signed-in user", async () => {
    const me = pendingReply()
    services.me = me.reply
    services.whoami = answeredNever()
    void bootstrapSession()
    const done = router.push("/tickets")
    await flushPromises()
    // Neither the page nor the sign-in page while the answer is pending.
    expect(router.currentRoute.value.matched).toEqual([])
    me.answer(account({ userId: "user-1" }))
    await flushPromises()
    await done
    expect(at()).toBe("/tickets")
  })

  it("opens on what Kratos knows when the backend hangs", async () => {
    services.me = answeredNever()
    services.whoami = whoamiActive()
    void bootstrapSession()
    await open("/tickets", 1600)
    expect(at()).toBe("/tickets")
  })

  it("sends a signed-out visitor to the sign-in page with the way back", async () => {
    void bootstrapSession()
    await open("/tickets?page=2")
    expect(router.currentRoute.value.query).toEqual({ redirect: "/tickets?page=2", reason: "auth-required" })
    expect(at()).toStartWith("/user/login")
  })

  it("is held back, not taken for signed out, when nobody answers", async () => {
    useUserStore().setUser({ userId: "user-1", role: "super_admin" })
    sessionHangs()
    void bootstrapSession()
    await open("/tickets", 4000)
    expect(at()).toBe("/")

    // From an open page the person stays where they are, with a way to retry.
    await open("/cards")
    await open("/admin/config", 4000)
    expect(at()).toBe("/cards")

    // Its button goes to the page that was asked for.
    services.me = account({ userId: "user-1", role: "super_admin" })
    services.whoami = whoamiActive("aal2")
    await endSession("unconfirmed")
    useUserStore().setSessionStatus("unknown")
    toasts.find((shown) => shown.id === "session-unconfirmed")!.action!.onClick()
    await pass(100)
    expect(at()).toBe("/tickets")
  })

  it("leaves the reason of a ban on screen instead of going to the sign-in page", async () => {
    sessionHangs()
    void bootstrapSession()
    const done = router.push("/tickets")
    await flushPromises()
    await endSession("banned")
    await flushPromises()
    await done
    expect(at()).toBe("/")

    // Somebody else may want to sign in after that.
    await open("/tickets")
    expect(at()).toStartWith("/user/login")
  })

  it("leaves it there as well when the ban was known before the first page started", async () => {
    await endSession("banned")
    await open("/tickets")
    expect(at()).toBe("/")
  })

  it("waits a moment for the reason when Kratos is first to say that the session is gone", async () => {
    services.me = answeredNever()
    services.logoutFlow = answeredNever()
    void bootstrapSession()
    const done = router.push("/tickets")
    // Kratos is asked after 1.5 seconds and knows no session.
    await pass(1900)
    expect(services.count("whoami")).toBe(1)
    void endSession("banned")
    await done
    expect(at()).toBe("/")
  })

  it("goes to the sign-in page when the backend stays silent about a session that is gone", async () => {
    services.me = answeredNever()
    void bootstrapSession()
    await open("/tickets", 2600)
    expect(at()).toStartWith("/user/login")
  })

  it("keeps the open page when the ban arrives on the way to another", async () => {
    sessionHangs()
    void bootstrapSession()
    await open("/cards")
    const done = router.push("/tickets")
    await flushPromises()
    await endSession("banned")
    await flushPromises()
    await done
    expect(at()).toBe("/cards")
  })

  it("asks again when the bootstrap ended without an answer", async () => {
    useUserStore().setSessionStatus("unknown")
    services.me = account({ userId: "user-1" })
    await open("/tickets")
    expect(at()).toBe("/tickets")
  })
})

describe("the sign-in page", () => {
  it("is not for somebody who is signed in", async () => {
    services.me = account({ userId: "user-1" })
    void bootstrapSession()
    await open("/user/login?redirect=/tickets")
    expect(at()).toBe("/tickets")

    await open("/cards")
    await open("/user/login?redirect=//evil.example")
    expect(at()).toBe("/")
  })

  it("opens for the second factor of a session that owes it", async () => {
    services.whoami = WHOAMI_SECOND_FACTOR
    void bootstrapSession()
    await open("/user/login?aal=aal2")
    expect(at()).toBe("/user/login?aal=aal2")
  })

  it("does not go round in circles while the backend hangs and Kratos has a session", async () => {
    services.me = answeredNever()
    services.whoami = whoamiActive()
    const visited: string[] = []
    router.afterEach((to) => void visited.push(to.fullPath))
    void bootstrapSession()
    await open("/user/login?redirect=/tickets", 1600)
    expect(visited).toEqual(["/tickets"])
  })
})

describe("a page that asked to know the session first", () => {
  it("opens for guests once it is known", async () => {
    const whoami = pendingReply()
    services.whoami = whoami.reply
    void bootstrapSession()
    const done = router.push("/oauth2/login")
    await flushPromises()
    expect(router.currentRoute.value.matched).toEqual([])
    whoami.answer({ status: 401 })
    await flushPromises()
    await done
    expect(at()).toBe("/oauth2/login")
  })
})

describe("the admin area", () => {
  const signedInAs = (role: string | undefined, aal: string) => {
    services.me = account({ userId: "user-1", role })
    services.whoami = whoamiActive(aal)
    void bootstrapSession()
  }

  it("opens for an admin who passed the second factor", async () => {
    signedInAs("admin", "aal2")
    await open("/admin/users")
    expect(at()).toBe("/admin/users")
  })

  it("asks an admin without it for the second factor, or to set one up", async () => {
    signedInAs("admin", "aal1")
    await open("/admin/users")
    expect(router.currentRoute.value).toMatchObject({
      name: "user.identityMfaSettings",
      query: { aal2_redirect: "/admin/users" },
    })

    services.whoami = WHOAMI_SECOND_FACTOR
    await open("/admin/users")
    expect(router.currentRoute.value).toMatchObject({ name: "user.login", query: { aal: "aal2", redirect: "/admin/users" } })
  })

  it("turns away an account without the role, and an admin from a super-admin page", async () => {
    signedInAs(undefined, "aal2")
    await open("/admin/users")
    expect(at()).toBe("/")

    useUserStore().replaceUser({ userId: "user-1", role: "admin" })
    await open("/admin/config")
    expect(at()).toBe("/admin/dashboard")
  })

  it("does not decide on a role it could not read", async () => {
    services.me = answeredNever()
    services.whoami = whoamiActive("aal2")
    void bootstrapSession()
    await open("/admin/users", 6000)
    expect(at()).toBe("/")
    expect(toasts.map((shown) => shown.id)).toEqual(["session-unconfirmed"])
  })

  it("does not open for a cached role once the session is gone", async () => {
    useUserStore().setUser({ userId: "user-1", role: "super_admin" })
    void bootstrapSession()
    await open("/admin/config")
    expect(router.currentRoute.value.query).toEqual({ redirect: "/admin/config", reason: "admin-required" })
  })
})
