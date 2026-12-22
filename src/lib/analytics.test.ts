import { describe, expect, it } from "bun:test"
import { createMemoryHistory, createRouter } from "vue-router"
import {
  GA_DISABLE_KEY,
  GA_MEASUREMENT_ID,
  configureAnalytics,
  followRouterInAnalytics,
  isPrivateAddress,
  toReportedAddress,
} from "@/lib/analytics"

const ORIGIN = "https://haruki.seiunx.com"

function fakeWindow(href: string, referrer = "") {
  const calls: unknown[][] = []
  const view = { location: { href }, document: { referrer }, gtag: (...args: unknown[]) => calls.push(args) } as unknown as Window & { [GA_DISABLE_KEY]?: boolean }
  return { view, calls }
}

describe("isPrivateAddress", () => {
  it("knows device codes, challenges, one-time codes and credentials", () => {
    expect(isPrivateAddress(`${ORIGIN}/device?user_code=BCDF-GHJK`)).toBe(true)
    expect(isPrivateAddress(`${ORIGIN}/oauth2/login?login_challenge=abc`)).toBe(true)
    expect(isPrivateAddress(`${ORIGIN}/logout?logout_challenge=abc`)).toBe(true)
    expect(isPrivateAddress(`${ORIGIN}/user/afdian/callback?code=abc&state=def`)).toBe(true)
    expect(isPrivateAddress(`${ORIGIN}/client-config-generator?ownerId=1&credential=jwt`)).toBe(true)
  })

  it("looks inside the page a sign-in returns to", () => {
    expect(isPrivateAddress(`${ORIGIN}/user/login?redirect=${encodeURIComponent("/device?user_code=BCDF-GHJK")}`)).toBe(true)
    const nested = `/user/login?redirect=${encodeURIComponent("/oauth2/login?login_challenge=abc")}`
    expect(isPrivateAddress(`${ORIGIN}/user/register?return_to=${encodeURIComponent(ORIGIN + nested)}`)).toBe(true)
  })

  it("covers the admin area and leaves ordinary pages alone", () => {
    expect(isPrivateAddress(`${ORIGIN}/admin/users?user=42`)).toBe(true)
    expect(isPrivateAddress(`${ORIGIN}/cards?page=2&sort=id%20desc`)).toBe(false)
    expect(isPrivateAddress(`${ORIGIN}/user/login?redirect=${encodeURIComponent("/cards?page=2")}`)).toBe(false)
    expect(isPrivateAddress("not a url")).toBe(false)
  })
})

it("reports the path and campaign tags only", () => {
  expect(toReportedAddress(`${ORIGIN}/cards?page=2&utm_source=qq&uid=1#top`)).toBe(`${ORIGIN}/cards?utm_source=qq`)
  expect(toReportedAddress("")).toBe("")
})

describe("configureAnalytics", () => {
  it("sends the first page view with a clean address and referrer", () => {
    const { view, calls } = fakeWindow(`${ORIGIN}/cards?q=miku`, `${ORIGIN}/user/login?redirect=%2Fcards`)
    configureAnalytics(view)
    expect(calls).toEqual([
      ["set", { page_location: `${ORIGIN}/cards` }],
      ["set", { page_referrer: `${ORIGIN}/user/login` }],
      ["config", GA_MEASUREMENT_ID],
    ])
    expect(view[GA_DISABLE_KEY]).toBeUndefined()
  })

  it("switches analytics off before the config when the address carries a secret", () => {
    const { view, calls } = fakeWindow(`${ORIGIN}/device?user_code=BCDF-GHJK`)
    configureAnalytics(view)
    expect(view[GA_DISABLE_KEY]).toBe(true)
    expect(JSON.stringify(calls)).not.toContain("BCDF")
  })

  it("does nothing without gtag", () => {
    expect(() => configureAnalytics({ location: { href: ORIGIN }, document: { referrer: "" } } as unknown as Window)).not.toThrow()
  })
})

it("judges an in-app navigation before the address changes and stays off afterwards", async () => {
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: "/:any(.*)*", component: { render: () => null } }] })
  const { view, calls } = fakeWindow(`${ORIGIN}/`)
  followRouterInAnalytics(router, view)

  await router.push("/cards?q=miku")
  expect(calls).toEqual([["set", { page_location: `${ORIGIN}/cards` }]])
  expect(view[GA_DISABLE_KEY]).toBeUndefined()

  let offBeforeChange: boolean | undefined
  router.beforeResolve(() => {
    offBeforeChange = view[GA_DISABLE_KEY]
  })
  await router.push({ path: "/user/login", query: { redirect: "/device?user_code=BCDF-GHJK" } })
  expect(offBeforeChange).toBe(true)
  await router.push("/cards")
  expect(view[GA_DISABLE_KEY]).toBe(true)
})
