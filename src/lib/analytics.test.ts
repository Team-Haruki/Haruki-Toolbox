import { describe, expect, test } from "bun:test"
import { nextTick } from "vue"
import { createMemoryHistory, createRouter, type RouteRecordRaw } from "vue-router"
import { GA_MEASUREMENT_ID, installAnalytics, REPORTED_ROUTES, reportedPagePath } from "@/lib/analytics"

// By its address: a typed import would make every page part of the unit tests' type check.
const { webRoutes } = await import(new URL("../modules/web/routes.ts", import.meta.url).href) as { webRoutes: RouteRecordRaw[] }

const ORIGIN = "https://haruki.seiunx.com"
const DISABLED = `ga-disable-${GA_MEASUREMENT_ID}` as const

/** The app's own route table, without its views and redirects. */
function withoutViews(routes: readonly RouteRecordRaw[]): RouteRecordRaw[] {
  return routes.map((route) => ({
    ...route,
    component: { render: () => null },
    redirect: undefined,
    children: withoutViews(route.children ?? []),
  }) as RouteRecordRaw)
}

function createAppRouter() {
  return createRouter({ history: createMemoryHistory(), routes: withoutViews(webRoutes) })
}

function reported(path: string) {
  return reportedPagePath(createAppRouter().resolve(path))
}

describe("reportedPagePath", () => {
  test("lists only patterns of the route table", () => {
    const patterns = new Set(createAppRouter().getRoutes().map((route) => route.path))
    expect([...REPORTED_ROUTES].filter((pattern) => !patterns.has(pattern))).toEqual([])
  })

  test("reports public pages", () => {
    expect(reported("/")).toBe("/")
    expect(reported("/cards/123")).toBe("/cards/123")
    expect(reported("/training/power")).toBe("/training/power")
    expect(reported("/upload-data?tab=file&type=suite")).toBe("/upload-data?tab=file&type=suite")
    expect(reported("/?utm_source=qq")).toBe("/?utm_source=qq")
  })

  test("drops every parameter that is not known to be harmless", () => {
    expect(reported("/cards?page=2&q=someone%40example.com&token=t")).toBe("/cards")
    expect(reported("/rank-border/detail?userId=7485966017421835&region=jp")).toBe("/rank-border/detail")
    expect(reported("/upload-data?tab=someone%40example.com")).toBe("/upload-data")
    expect(reported("/cards/someone@example.com")).toBe("/cards/:cardId")
    expect(reported("/cards#access_token=abc")).toBe("/cards")
  })

  test("reports nothing of the pages whose address carries a code, an id or a search", () => {
    for (const path of [
      "/user/afdian/callback?code=abc&state=def",
      "/user/login?redirect=%2Fuser%2Fafdian%2Fcallback%3Fcode%3Dabc",
      "/user/register?return_to=x",
      "/user/recovery?flow=abc",
      "/user/reset-password/hash",
      "/user/verification?flow=abc&code=123456",
      "/user/game-account-bindings",
      "/oauth2/login?login_challenge=abc",
      "/oauth2/consent?consent_challenge=abc",
      "/device?user_code=BCDF-GHJK",
      "/logout?logout_challenge=abc",
      "/admin/users?q=someone",
      "/admin/users/12345",
      "/admin/upload-logs?uid=12345",
      "/tickets/12345",
      "/music/playlists/12345",
      "/no/such/page",
    ]) {
      expect(reported(path)).toBeNull()
    }
  })
})

describe("installAnalytics", () => {
  function setUp(referrer = "") {
    const loaded: string[] = []
    const view = {
      location: { origin: ORIGIN },
      document: {
        title: "Haruki Toolbox",
        referrer,
        createElement: () => ({ src: "" }),
        head: { append: (script: { src: string }) => loaded.push(script.src) },
      },
    } as unknown as Window & Record<typeof DISABLED, boolean> & { dataLayer?: IArguments[] }
    const router = createAppRouter()
    installAnalytics(router, view, true)
    const sent = () => (view.dataLayer ?? []).map((command) => Array.from(command) as unknown[])
    const visits = () => sent().filter(([command]) => command === "event").map(([, , page]) => page as Record<string, string>)
    return { loaded, router, sent, view, visits }
  }

  test("loads the tag with the first page that is counted, and never lets it read the address", async () => {
    const { loaded, router, sent, view, visits } = setUp()
    await router.push("/admin/users?q=someone")
    expect(loaded).toEqual([])
    expect(sent()).toEqual([])
    expect(view[DISABLED]).toBe(true)

    await router.push("/cards?q=someone")
    await nextTick()
    expect(loaded).toEqual([`https://www.googletagmanager.com/gtag/js?id=${GA_MEASUREMENT_ID}`])
    expect(view[DISABLED]).toBe(false)
    expect(Object.prototype.toString.call(view.dataLayer?.[0])).toBe("[object Arguments]")
    expect(sent().map(([command]) => command)).toEqual(["js", "set", "config", "event"])
    expect(sent()[2]).toEqual(["config", GA_MEASUREMENT_ID, { send_page_view: false }])
    expect(visits()).toEqual([{ page_location: `${ORIGIN}/cards`, page_referrer: "", page_title: "Haruki Toolbox" }])
  })

  test("counts a page once, not each change of its filters, and is off in between", async () => {
    const { loaded, router, view, visits } = setUp()
    await router.push("/cards")
    await router.push("/cards?page=2")
    await router.push("/cards/12")
    await router.push("/user/afdian/callback?code=abc&state=def")
    expect(view[DISABLED]).toBe(true)
    await router.push("/events")
    await nextTick()
    expect(view[DISABLED]).toBe(false)
    expect(loaded).toHaveLength(1)
    expect(visits().map((visit) => [visit.page_location, visit.page_referrer])).toEqual([
      [`${ORIGIN}/cards`, ""],
      [`${ORIGIN}/cards/12`, `${ORIGIN}/cards`],
      [`${ORIGIN}/events`, `${ORIGIN}/cards/12`],
    ])
  })

  test("cleans a referrer of this site and keeps another site's", async () => {
    const own = setUp(`${ORIGIN}/user/login?redirect=%2Fdevice%3Fuser_code%3DBCDF-GHJK`)
    await own.router.push("/")
    await nextTick()
    expect(own.visits()[0].page_referrer).toBe(ORIGIN)

    const other = setUp("https://search.example/")
    await other.router.push("/")
    await nextTick()
    expect(other.visits()[0].page_referrer).toBe("https://search.example/")
  })

  test("does nothing outside production builds", async () => {
    const router = createAppRouter()
    const view = {} as Window
    installAnalytics(router, view, false)
    await router.push("/")
    expect(view).toEqual({} as Window)
  })
})
