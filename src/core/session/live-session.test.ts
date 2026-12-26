import { installStorageStubs } from "@/core/session/session-test-storage"
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, mock } from "bun:test"
import { createPinia, setActivePinia } from "pinia"
import { createMemoryHistory, createRouter, type Router } from "vue-router"
import { forgetKratosSessionState } from "@/core/session/assurance"
import { endSession } from "@/core/session/end-session"
import { installSessionSync } from "@/core/session/live-session"
import { FakeSessionServices, WHOAMI_NONE, account, whoamiActive } from "@/core/session/session-test-support"
import { useUserStore } from "@/shared/stores/user"

const showToast = () => undefined
void mock.module("vue-sonner", () => ({
  toast: Object.assign(showToast, { error: showToast, success: showToast, info: showToast, warning: showToast, dismiss: showToast }),
}))

const page = { render: () => null }
let router: Router
let services: FakeSessionServices
let reloads = 0
let otherTab: BroadcastChannel
let showPage: (event: { persisted: boolean }) => void

const browser = {
  window: {
    addEventListener: (type: string, listener: typeof showPage) => {
      if (type === "pageshow") showPage = listener
    },
    location: { origin: "https://toolbox.example", reload: () => { reloads += 1 } },
  },
  document: { addEventListener: () => undefined, visibilityState: "visible" },
}

/** A message takes a few turns of the event loop to arrive, and the answers after it a few more. */
async function settle() {
  for (let turn = 0; turn < 10; turn += 1) {
    await new Promise((resolve) => setTimeout(resolve, 2))
  }
}

function stubBrowser() {
  for (const [name, value] of Object.entries(browser)) {
    Object.defineProperty(globalThis, name, { configurable: true, value })
  }
}

function restoreBrowser() {
  for (const name of Object.keys(browser)) {
    Reflect.deleteProperty(globalThis, name)
  }
}

beforeAll(() => {
  stubBrowser()
  // Listens once; the router is made anew for every test.
  installSessionSync(new Proxy({} as Router, { get: (_, key) => Reflect.get(router, key) as unknown }))
  otherTab = new BroadcastChannel("haruki-toolbox:session")
})

afterAll(() => {
  otherTab.close()
  restoreBrowser()
})

beforeEach(async () => {
  stubBrowser()
  setActivePinia(createPinia())
  installStorageStubs()
  forgetKratosSessionState()
  reloads = 0
  services = new FakeSessionServices()
  services.install()
  router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: "/cards", component: page },
      { path: "/tickets", component: page, meta: { requiresAuth: true } },
      { path: "/user/login", name: "user.login", component: page },
    ],
  })
  await router.push("/tickets")
})

afterEach(() => {
  services.restore()
  restoreBrowser()
})

function signInHere(userId: string) {
  useUserStore().setUser({ userId, name: "Haruki" })
  useUserStore().setSettingsSyncState("synced")
  useUserStore().setSessionStatus("signed-in")
}

describe("a document that Back brings back", () => {
  it("stays as it is for somebody who never signed in", async () => {
    await endSession("expired")
    showPage({ persisted: true })
    await settle()
    expect([reloads, services.calls]).toEqual([0, []])
  })

  it("starts over when a later document signed in, out or somebody else in, also when nobody answers", () => {
    services.whoami = { status: 503 }
    for (const [here, later] of [[null, "user-1"], ["user-1", null], ["user-1", "user-2"]]) {
      if (here) signInHere(here)
      sessionStorage.setItem("user", JSON.stringify({ userId: here }))
      showPage({ persisted: true })
      expect(reloads).toBe(0)
      sessionStorage.setItem("user", JSON.stringify({ userId: later }))
      showPage({ persisted: true })
      expect(reloads).toBe(1)
      reloads = 0
    }
  })

  it("starts over when the account of this document was signed out", async () => {
    useUserStore().setUser({ userId: "user-1", name: "Haruki" })
    useUserStore().setSessionStatus("signed-in")
    await endSession("sign-out")
    showPage({ persisted: false })
    expect(reloads).toBe(0)
    showPage({ persisted: true })
    expect(reloads).toBe(1)
  })

  it("asks whose session it is now when it still shows an account", async () => {
    useUserStore().setUser({ userId: "user-1", name: "Haruki" })
    useUserStore().setSessionStatus("signed-in")
    services.whoami = WHOAMI_NONE
    showPage({ persisted: true })
    await settle()
    expect(useUserStore().sessionStatus).toBe("signed-out")
    expect(useUserStore().userId).toBeNull()
    expect(router.currentRoute.value.path).toBe("/user/login")
  })
})

describe("what another tab did", () => {
  it("gives the account to a tab that waited for the address to be confirmed", async () => {
    useUserStore().setSessionStatus("signed-in")
    useUserStore().setVerificationRequired(true)
    services.whoami = whoamiActive()
    otherTab.postMessage({ userId: "user-1" })
    await settle()
    expect(useUserStore().userId).toBeNull()

    services.me = account({ userId: "user-1", name: "Haruki" })
    otherTab.postMessage({ userId: "user-1" })
    await settle()
    expect([useUserStore().userId, useUserStore().isVerificationRequired, reloads]).toEqual(["user-1", false, 0])
  })

  it("signs a signed-out tab in", async () => {
    useUserStore().setSessionStatus("signed-out")
    services.me = account({ userId: "user-1", name: "Haruki" })
    services.whoami = whoamiActive()
    otherTab.postMessage({ userId: "user-1" })
    await settle()
    expect([useUserStore().sessionStatus, useUserStore().userId]).toEqual(["signed-in", "user-1"])
  })

  it("believes the services and not the message", async () => {
    useUserStore().setSessionStatus("signed-out")
    otherTab.postMessage({ userId: "user-1" })
    await settle()
    expect([useUserStore().sessionStatus, useUserStore().userId]).toEqual(["signed-out", null])

    signInHere("user-1")
    services.me = account({ userId: "user-1" })
    services.whoami = whoamiActive()
    otherTab.postMessage({ userId: null })
    await settle()
    expect([useUserStore().sessionStatus, router.currentRoute.value.path]).toEqual(["signed-in", "/tickets"])
  })

  it("asks nobody about the account that is on screen already", async () => {
    signInHere("user-1")
    otherTab.postMessage({ userId: "user-1" })
    await settle()
    expect(services.calls).toEqual([])
  })

  it("starts over as the account that signed in there", async () => {
    signInHere("user-1")
    services.me = account({ userId: "user-2" })
    services.whoami = whoamiActive()
    otherTab.postMessage({ userId: "user-2" })
    await settle()
    expect([reloads, useUserStore().userId]).toEqual([1, null])
  })

  it("signs out here too, and moves only a page that needs an account", async () => {
    services.whoami = WHOAMI_NONE
    signInHere("user-1")
    otherTab.postMessage({ userId: null })
    await settle()
    expect([useUserStore().sessionStatus, router.currentRoute.value.path]).toEqual(["signed-out", "/user/login"])

    await router.push("/cards")
    signInHere("user-1")
    otherTab.postMessage({ userId: null })
    await settle()
    expect([useUserStore().sessionStatus, router.currentRoute.value.path]).toEqual(["signed-out", "/cards"])
  })
})
