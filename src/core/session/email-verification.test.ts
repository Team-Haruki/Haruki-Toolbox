import { installStorageStubs } from "@/core/session/session-test-storage"
import { beforeEach, describe, expect, it } from "bun:test"
import { createPinia, setActivePinia } from "pinia"
import { createMemoryHistory, createRouter, type Router } from "vue-router"
import { flushPromises } from "@/core/session/session-test-support"
import { useUserStore } from "@/shared/stores/user"
import { followEmailVerification, isAddressUnverified, resolveVerificationRedirect } from "./email-verification"

const page = { render: () => null }
let router: Router

beforeEach(() => {
  setActivePinia(createPinia())
  installStorageStubs()
  router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: "/", component: page },
      { path: "/cards", component: page },
      { path: "/oauth2/login", name: "oauth.login", component: page, meta: { waitsForSession: true } },
      { path: "/logout", name: "oauth.logout", component: page, meta: { waitsForSession: true } },
      { path: "/user/verification", name: "user.verification", component: page },
      { path: "/user/recovery", name: "user.recovery", component: page },
      { path: "/user/settings", name: "user.settings", component: page, meta: { requiresAuth: true } },
      { path: "/user/identity-settings/profile", name: "user.identityProfileSettings", component: page, meta: { requiresAuth: true } },
    ],
  })
  router.beforeEach((to) => resolveVerificationRedirect(to))
})

const at = () => router.currentRoute.value.fullPath
const verificationOf = (path: string) => router.resolve({ name: "user.verification", query: { return_to: path } }).fullPath

describe("isAddressUnverified", () => {
  const session = (verified: boolean) => ({
    identity: { traits: { email: "a@example.com" }, verifiable_addresses: [{ value: "a@example.com", verified }] },
  })

  it("needs an address that waits for its confirmation", () => {
    expect(isAddressUnverified(session(false))).toBe(true)
    expect(isAddressUnverified(session(true))).toBe(false)
    expect(isAddressUnverified({ identity: { traits: {} } })).toBe(false)
    expect(isAddressUnverified({})).toBe(false)
  })
})

describe("while there is no account yet", () => {
  beforeEach(() => useUserStore().setVerificationRequired(true))

  it("leads the pages that need one to the verification, with their whole address", async () => {
    for (const path of ["/oauth2/login?login_challenge=a%2Bb&x=1", "/user/settings"]) {
      await router.push(path)
      expect(at()).toBe(verificationOf(path))
    }
  })

  it("leaves the pages alone that work without one", async () => {
    for (const path of ["/cards", "/logout?logout_challenge=1", "/user/recovery", "/user/identity-settings/profile", "/user/settings?flow=1"]) {
      await router.push(path)
      expect(at()).toBe(path)
    }
  })
})

describe("followEmailVerification", () => {
  it("takes the person there once, from the page they are on", async () => {
    followEmailVerification(router)
    await router.push("/cards?id=7")
    expect(at()).toBe("/cards?id=7")

    useUserStore().setVerificationRequired(true)
    await flushPromises()
    expect(at()).toBe(verificationOf("/cards?id=7"))

    // Asked once: public pages can be read afterwards.
    await router.push("/")
    await flushPromises()
    expect(at()).toBe("/")
  })

  it("follows the first page when the answer came before it", async () => {
    followEmailVerification(router)
    useUserStore().setVerificationRequired(true)
    await flushPromises()
    await router.push("/cards")
    await flushPromises()
    expect(at()).toBe(verificationOf("/cards"))
  })

  it("does not call anybody away from changing the address", async () => {
    followEmailVerification(router)
    await router.push("/user/settings?flow=1")
    useUserStore().setVerificationRequired(true)
    await flushPromises()
    expect(at()).toBe("/user/settings?flow=1")
  })
})
