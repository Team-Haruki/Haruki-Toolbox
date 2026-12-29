import "@/core/session/session-test-storage"
import { afterEach, beforeEach, describe, expect, setSystemTime, test } from "bun:test"
import { nextTick } from "vue"
import { createMemoryHistory, createRouter, type RouteRecordRaw } from "vue-router"
import { installStorageStubs } from "@/core/session/session-test-storage"
import { GA_MEASUREMENT_ID, installAnalytics, REPORTED_ROUTES, reportedPagePath } from "@/lib/analytics"

// By its address: a typed import would make every page part of the unit tests' type check.
const { webRoutes } = await import(new URL("../modules/web/routes.ts", import.meta.url).href) as { webRoutes: RouteRecordRaw[] }

const ORIGIN = "https://haruki.seiunx.com"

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
  type Extras = { referrer?: string, cookie?: string, more?: Record<string, unknown> }

  beforeEach(installStorageStubs)
  afterEach(() => {
    installStorageStubs()
    setSystemTime()
  })

  /** One opened document; the browser's storage outlives it. */
  function open({ referrer = "", cookie = "", more = {} }: Extras = {}) {
    const requests: { url: URL, init: RequestInit }[] = []
    const written: string[] = []
    const view = {
      ...more,
      location: { origin: ORIGIN },
      screen: { width: 390, height: 844 },
      navigator: { language: "zh-CN" },
      document: {
        title: "Haruki Toolbox",
        referrer,
        location: { hostname: "haruki.seiunx.com" },
        get cookie() {
          return cookie
        },
        set cookie(value: string) {
          written.push(value)
        },
      },
      fetch: (url: string, init: RequestInit) => {
        requests.push({ url: new URL(url), init })
        return Promise.reject(new TypeError("blocked"))
      },
    } as unknown as Window
    const router = createAppRouter()
    installAnalytics(router, view, true)
    async function visit(...paths: string[]) {
      for (const path of paths) {
        await router.push(path)
        await nextTick()
      }
      return requests.map(({ url }) => Object.fromEntries(url.searchParams))
    }
    return { requests, visit, written }
  }

  test("sends a visit and nothing that is not listed", async () => {
    setSystemTime(new Date("2026-12-26T00:00:00Z"))
    const { requests, visit } = open()
    const [hit] = await visit("/cards?q=someone")
    expect(requests[0].url.href).toStartWith("https://www.google-analytics.com/g/collect?")
    expect(requests[0].init).toEqual({ method: "POST", mode: "no-cors", credentials: "omit", keepalive: true, signal: expect.any(AbortSignal) })
    expect(hit).toEqual({
      v: "2",
      tid: GA_MEASUREMENT_ID,
      _p: expect.stringMatching(/^\d+$/),
      cid: expect.stringMatching(/^\d+\.1798243200$/),
      sr: "390x844",
      ul: "zh-cn",
      _s: "1",
      dl: `${ORIGIN}/cards`,
      dr: "",
      dt: "Haruki Toolbox",
      sid: "1798243200",
      sct: "1",
      seg: "0",
      en: "page_view",
      _fv: "1",
      _nsi: "1",
      _ss: "1",
    })
  })

  test("counts a page once, not each change of its filters, and no page that is not listed", async () => {
    const { visit } = open()
    const hits = await visit("/admin/users?q=someone", "/cards", "/cards?page=2", "/cards/12", "/user/afdian/callback?code=abc&state=def", "/events")
    expect(hits.map(({ dl, dr, _s, seg }) => [dl, dr, _s, seg])).toEqual([
      [`${ORIGIN}/cards`, "", "1", "0"],
      [`${ORIGIN}/cards/12`, `${ORIGIN}/cards`, "2", "1"],
      [`${ORIGIN}/events`, `${ORIGIN}/cards/12`, "3", "1"],
    ])
  })

  test("knows a visitor again, in the same session or half an hour later in a new one", async () => {
    setSystemTime(new Date("2026-12-26T00:00:00Z"))
    const [first] = await open().visit("/cards")
    setSystemTime(new Date("2026-12-26T00:29:00Z"))
    const [reopened] = await open().visit("/cards")
    expect(reopened).toMatchObject({ cid: first.cid, sid: first.sid, sct: "1", seg: "1" })
    expect(reopened).not.toHaveProperty("_ss")

    setSystemTime(new Date("2026-12-26T01:00:00Z"))
    const [later] = await open().visit("/cards")
    expect(later).toMatchObject({ cid: first.cid, sid: "1798246800", sct: "2", seg: "0", _ss: "1" })
    expect(later).not.toHaveProperty("_fv")
  })

  test("takes over the visitor of Google's tag and removes its cookies", async () => {
    const { visit, written } = open({ cookie: "theme=dark; _ga=GA1.1.1113036105.1798265191; _ga_3VHNZT3G3P=GS2.1.s1798265191$o1" })
    const hits = await visit("/cards", "/events")
    expect(hits.map(({ cid }) => cid)).toEqual(["1113036105.1798265191", "1113036105.1798265191"])
    expect(hits[0]).not.toHaveProperty("_fv")
    expect(written).toEqual([
      "_ga=; path=/; max-age=0; domain=seiunx.com",
      "_ga_3VHNZT3G3P=; path=/; max-age=0; domain=seiunx.com",
    ])
  })

  test("keeps one visitor for as long as the page where nothing can be stored", async () => {
    localStorage.setItem = () => {
      throw new DOMException("full", "QuotaExceededError")
    }
    const hits = await open().visit("/cards", "/events")
    expect(hits[1]).toMatchObject({ cid: hits[0].cid, sid: hits[0].sid, sct: "1" })
  })

  test("goes on with its own session where an old visit cannot be overwritten", async () => {
    setSystemTime(new Date("2026-12-26T00:00:00Z"))
    const [first] = await open().visit("/cards")
    localStorage.setItem = () => {
      throw new DOMException("full", "QuotaExceededError")
    }
    setSystemTime(new Date("2026-12-26T01:00:00Z"))
    const hits = await open().visit("/cards", "/events")
    expect(hits.map((hit) => [hit.cid, hit.sid, hit.sct, "_ss" in hit])).toEqual([
      [first.cid, "1798246800", "2", true],
      [first.cid, "1798246800", "2", false],
    ])
  })

  test("does not trust what it finds in the storage", async () => {
    for (const value of ["{", "7", JSON.stringify({ id: "someone@example.com", session: 1, sessionCount: 1, lastVisit: Date.now() })]) {
      localStorage.setItem("haruki:analytics:visitor", value)
      const [hit] = await open().visit("/cards")
      expect(hit).toMatchObject({ cid: expect.stringMatching(/^\d+\.\d+$/), _fv: "1" })
    }
  })

  test("cleans a referrer of this site and names only the site of another one", async () => {
    const [own] = await open({ referrer: `${ORIGIN}/user/login?redirect=%2Fdevice%3Fuser_code%3DBCDF-GHJK` }).visit("/")
    expect(own.dr).toBe(ORIGIN)
    const [other] = await open({ referrer: "https://search.example/results?q=someone" }).visit("/")
    expect(other.dr).toBe("https://search.example/")
    const [app] = await open({ referrer: "android-app://com.example.reader/" }).visit("/")
    expect(app.dr).toBe("android-app://com.example.reader/")
  })

  test("respects Google's two ways of opting out", async () => {
    for (const more of [{ [`ga-disable-${GA_MEASUREMENT_ID}`]: true }, { _gaUserPrefs: { ioo: () => true } }]) {
      expect(await open({ more }).visit("/")).toEqual([])
    }
    expect(localStorage.getItem("haruki:analytics:visitor")).toBeNull()
  })

  test("does nothing outside production builds", async () => {
    const router = createAppRouter()
    const view = {} as Window
    installAnalytics(router, view, false)
    await router.push("/")
    expect(view).toEqual({} as Window)
  })
})
