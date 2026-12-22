import { installStorageStubs } from "./session-test-storage"
import { afterEach, beforeEach, describe, expect, it } from "bun:test"
import { createPinia, setActivePinia } from "pinia"
import { translate } from "@/shared/i18n"
import { useUserStore } from "@/shared/stores/user"
import { registerAccountData } from "./account-data"
import { forgetKratosSessionState, loadKratosSessionState } from "./assurance"
import { endSession, lastSessionEndCause, signOutAndLeave } from "./end-session"
import { currentSessionEpoch } from "./local-session"
import { FakeSessionServices, WHOAMI_NONE, pendingReply, whoamiActive } from "./session-test-support"

let services: FakeSessionServices
let cleared: number
let unregister: () => void

beforeEach(() => {
  installStorageStubs()
  setActivePinia(createPinia())
  forgetKratosSessionState()
  services = new FakeSessionServices()
  services.install()
  cleared = 0
  unregister = registerAccountData({
    clear: () => {
      cleared += 1
    },
  })
  useUserStore().setUser({ userId: "user-1", name: "Haruki" })
  useUserStore().setSessionStatus("signed-in")
})

afterEach(() => {
  unregister()
  services.restore()
})

const signedIn = () => [useUserStore().sessionStatus, useUserStore().userId]

describe("endSession", () => {
  it("ends the Kratos session before anything changes here", async () => {
    const done = endSession("sign-out")
    expect(signedIn()).toEqual(["signed-in", "user-1"])
    await done
    expect(services.calls).toEqual(["logout-flow", "logout"])
    expect(signedIn()).toEqual(["signed-out", null])
    expect(cleared).toBe(1)
  })

  it("reports a failed sign-out and leaves everything as it was", async () => {
    for (const failure of [
      { logoutFlow: { status: 500 } },
      { logoutFlow: { status: 503 } },
      { logoutFlow: "network-error" as const },
      { logoutFlow: { status: 200, body: {} } },
      { logout: { status: 500 } },
      { logout: "network-error" as const },
    ]) {
      const working = { logoutFlow: services.logoutFlow, logout: services.logout }
      Object.assign(services, failure)
      const epoch = currentSessionEpoch()
      // The text is for the person, not the raw Kratos failure.
      await expect(endSession("sign-out")).rejects.toThrow(translate("core.auth.signOutFailedDescription"))
      expect(signedIn()).toEqual(["signed-in", "user-1"])
      expect(currentSessionEpoch()).toBe(epoch)
      expect(cleared).toBe(0)
      Object.assign(services, working)
    }

    await endSession("sign-out")
    expect(signedIn()).toEqual(["signed-out", null])
  })

  it("counts a session Kratos no longer knows as signed out", async () => {
    services.logoutFlow = { status: 401 }
    await endSession("sign-out")
    expect(services.calls).toEqual(["logout-flow"])
    expect(signedIn()).toEqual(["signed-out", null])

    useUserStore().setSessionStatus("signed-in")
    services.logoutFlow = new FakeSessionServices().logoutFlow
    services.logout = { status: 401 }
    await endSession("sign-out")
    expect(signedIn()).toEqual(["signed-out", null])
  })

  it("does not ask Kratos again about a session that expired", async () => {
    await endSession("expired")
    expect(services.calls).toEqual([])
    expect(signedIn()).toEqual(["signed-out", null])
    expect(cleared).toBe(1)
  })

  it("ends a banned session here at once, and even when Kratos fails", async () => {
    const logoutFlow = pendingReply()
    services.logoutFlow = logoutFlow.reply
    const done = endSession("banned")
    expect(signedIn()).toEqual(["signed-out", null])
    expect(lastSessionEndCause()).toBe("banned")
    expect(cleared).toBe(1)

    logoutFlow.answer({ status: 500 })
    await done
    expect(services.calls).toEqual(["logout-flow"])
  })

  it("does not remember what Kratos said while a banned session was still ending there", async () => {
    services.whoami = whoamiActive()
    const done = endSession("banned")
    expect((await loadKratosSessionState())?.status).toBe("active")
    await done
    services.whoami = WHOAMI_NONE
    expect((await loadKratosSessionState())?.status).toBe("none")
  })

  it("keeps the cached data when nobody confirmed that the session is over", async () => {
    await endSession("unconfirmed")
    expect(services.calls).toEqual([])
    expect(signedIn()).toEqual(["signed-out", null])
    expect(cleared).toBe(0)
  })

  it("forgets what Kratos said about the session that ended", async () => {
    services.whoami = whoamiActive("aal2")
    expect((await loadKratosSessionState())?.status).toBe("active")
    await endSession("sign-out")
    services.whoami = WHOAMI_NONE
    expect((await loadKratosSessionState())?.status).toBe("none")
  })
})

describe("what the other tabs hear", () => {
  // The channel opens with the first message and wants a window, which this file has only here.
  const heard: unknown[] = []
  let otherTab: BroadcastChannel

  beforeEach(() => {
    heard.length = 0
    Object.defineProperty(globalThis, "window", { configurable: true, value: {} })
    otherTab = new BroadcastChannel("haruki-toolbox:session")
    otherTab.onmessage = (event: MessageEvent<unknown>) => void heard.push(event.data)
  })

  afterEach(() => {
    otherTab.close()
    delete (globalThis as { window?: unknown }).window
  })

  const delivered = () => new Promise((resolve) => setTimeout(resolve, 20))

  for (const cause of ["sign-out", "expired", "banned"] as const) {
    it(`is that nobody is signed in after "${cause}"`, async () => {
      await endSession(cause)
      await delivered()
      expect(heard).toEqual([{ userId: null }])
    })
  }

  it("is nothing while the session may be alive", async () => {
    await endSession("unconfirmed")
    services.logout = { status: 500 }
    await expect(endSession("sign-out")).rejects.toThrow()
    await delivered()
    expect(heard).toEqual([])
  })
})

describe("signOutAndLeave", () => {
  const visited: string[] = []

  beforeEach(() => {
    visited.length = 0
    Object.defineProperty(globalThis, "window", {
      configurable: true,
      value: { location: { assign: (path: string) => visited.push(path) } },
    })
  })

  afterEach(() => {
    delete (globalThis as { window?: unknown }).window
  })

  it("leaves for the sign-in page only once the session is over", async () => {
    services.logoutFlow = { status: 500 }
    await expect(signOutAndLeave()).rejects.toThrow()
    expect(visited).toEqual([])

    services.logoutFlow = { status: 401 }
    await signOutAndLeave()
    expect(visited).toEqual(["/user/login"])
  })
})
