import { expect, test, type Page, type Route } from "@playwright/test"

// Who is signed in, when the services are slow or refuse: the backend's
// `/api/user/me`, Kratos' whoami and logout, and an app's Hydra logout
// request are answered (or not) one by one here.

const APP_HOST = "127.0.0.1:4173"
const APP_ORIGIN = `http://${APP_HOST}`
// `.env.e2e` points the identity service and the backend at the same closed port.
const SERVICE_ORIGIN = "http://127.0.0.1:9"
const USER_ID = "session-e2e"
const CHECKING = /^(正在确认登录状态|Checking your sign-in)$/
const SIGN_OUT = /^(退出登录|Sign out)$/

interface Reply {
  status: number
  body?: unknown
}
/** `null` accepts the request and never answers it. */
type Answer = Reply | null

const ME: Reply = {
  status: 200,
  body: { status: 200, message: "ok", updatedData: { userId: USER_ID, name: "Kanade", role: "user", gameAccountBindings: [] } },
}
const ME_REFUSED: Reply = { status: 401, body: { status: 401, message: "unauthorized" } }
const WHOAMI_ACTIVE: Reply = {
  status: 200,
  body: {
    id: "e2e-session",
    active: true,
    authenticator_assurance_level: "aal1",
    identity: { id: "e2e-identity", traits: { email: "kanade@example.com", name: "Kanade" }, metadata_public: { public_user_id: USER_ID } },
  },
}
const WHOAMI_NONE: Reply = { status: 401, body: { error: { id: "session_inactive", code: 401 } } }
const WHOAMI_SECOND_FACTOR: Reply = { status: 403, body: { error: { id: "session_aal2_required", code: 403 } } }
const LOGOUT_FLOW: Reply = {
  status: 200,
  body: { logout_token: "e2e", logout_url: `${SERVICE_ORIGIN}/self-service/logout?token=e2e` },
}
const DOWN: Reply = { status: 503, body: { error: { code: 503 } } }

/**
 * Answers every request to the services by path; a test changes an answer
 * while the page is open. What is not listed cannot be reached.
 */
async function mockServices(page: Page, answers: Record<string, Answer>) {
  const calls: string[] = []
  const documents: string[] = []
  page.on("request", (request) => {
    if (request.isNavigationRequest() && request.frame() === page.mainFrame()) {
      documents.push(new URL(request.url()).pathname)
    }
  })
  await page.addInitScript(() => {
    localStorage.setItem("settings", JSON.stringify({ locale: "zh-CN", theme: "light" }))
  })

  const waiting = new Map<string, Route[]>()
  const reply = (route: Route, answer: Reply) => route.fulfill({
    status: answer.status,
    contentType: "application/json",
    headers: { "access-control-allow-origin": APP_ORIGIN, "access-control-allow-credentials": "true" },
    body: answer.body === undefined ? "" : JSON.stringify(answer.body),
  })
  await page.route("**/*", (route) => {
    const url = new URL(route.request().url())
    if (url.host === APP_HOST) return route.continue()
    if (url.origin !== SERVICE_ORIGIN) return route.abort()
    calls.push(url.pathname)
    const answer = answers[url.pathname]
    if (answer === undefined) return route.abort()
    if (answer) return reply(route, answer)
    waiting.set(url.pathname, [...waiting.get(url.pathname) ?? [], route])
  })

  return {
    calls,
    /** Path of every document the tab loaded, in order. */
    documents,
    count: (path: string) => calls.filter((call) => call === path).length,
    /** Answers from now on, the requests that are waiting included. */
    async answer(path: string, answer: Reply) {
      answers[path] = answer
      const routes = waiting.get(path) ?? []
      waiting.delete(path)
      await Promise.all(routes.map((route) => reply(route, answer)))
    },
  }
}

const accountButton = (page: Page, name: string | RegExp) => page.getByRole("button", { name })

async function signOutFromSidebar(page: Page) {
  await accountButton(page, /Kanade/).click()
  await page.getByRole("menuitem", { name: SIGN_OUT }).click()
}

test.describe("while the backend does not say who is signed in", () => {
  test("a page that needs an account opens on the word of Kratos", async ({ page }) => {
    const services = await mockServices(page, { "/api/user/me": null, "/sessions/whoami": WHOAMI_ACTIVE })
    await page.goto("/tickets/new")

    await expect(accountButton(page, /Kanade/)).toBeVisible()
    await expect(page).toHaveURL(/\/tickets\/new$/)
    // One document: the tab never went round between the app and Kratos.
    expect(services.documents).toEqual(["/tickets/new"])
    expect(services.count("/self-service/login/browser")).toBe(0)

    await services.answer("/api/user/me", ME)
    await expect(accountButton(page, /Kanade/)).toBeVisible()
    await expect(page).toHaveURL(/\/tickets\/new$/)
  })

  test("the sign-in page lets a signed-in person through and starts no flow", async ({ page }) => {
    const services = await mockServices(page, { "/api/user/me": null, "/sessions/whoami": WHOAMI_ACTIVE })
    await page.goto("/user/login?redirect=/tickets/new")

    await expect(page).toHaveURL(/\/tickets\/new$/)
    await expect(accountButton(page, /Kanade/)).toBeVisible()
    expect(services.documents).toEqual(["/user/login"])
    expect(services.count("/self-service/login/browser")).toBe(0)
  })

  test("a public page is there at once, and a page that needs an account is held back, not sent to sign in", async ({ page }) => {
    const services = await mockServices(page, { "/api/user/me": null, "/sessions/whoami": null })
    await page.goto("/")
    await expect(page.getByRole("heading", { name: "Haruki 工具箱", exact: true })).toBeVisible()
    // Neither an account nor "not signed in" while nobody has answered.
    await expect(accountButton(page, CHECKING)).toBeDisabled()
    await expect(page.getByText("未登录", { exact: true })).toHaveCount(0)

    await page.goto("/tickets/new")
    const notice = page.getByText("暂时无法确认登录状态")
    await expect(notice).toBeVisible({ timeout: 10_000 })
    await expect(page).toHaveURL(`${APP_ORIGIN}/`)
    expect(services.documents).toEqual(["/", "/tickets/new"])

    await services.answer("/api/user/me", ME)
    await expect(accountButton(page, /Kanade/)).toBeVisible()
    await page.getByRole("button", { name: "重试", exact: true }).click()
    await expect(page).toHaveURL(/\/tickets\/new$/)
    await expect(notice).toHaveCount(0)
    expect(services.count("/self-service/login/browser")).toBe(0)
  })
})

test("a sign-out that Kratos refuses says so, keeps the account and can be repeated", async ({ page }) => {
  const services = await mockServices(page, {
    "/api/user/me": ME,
    "/sessions/whoami": WHOAMI_ACTIVE,
    "/self-service/logout/browser": DOWN,
    "/self-service/logout": { status: 204 },
  })
  await page.goto("/")
  await signOutFromSidebar(page)

  await expect(page.getByText("退出登录失败")).toBeVisible()
  await expect(page.getByText("你仍处于登录状态，请检查网络后重试")).toBeVisible()
  await expect(accountButton(page, /Kanade/)).toBeVisible()
  expect(services.documents).toEqual(["/"])

  await services.answer("/self-service/logout/browser", LOGOUT_FLOW)
  await services.answer("/api/user/me", ME_REFUSED)
  await services.answer("/sessions/whoami", WHOAMI_NONE)
  await page.getByRole("button", { name: "重试", exact: true }).click()
  await page.waitForURL(/\/user\/login$/)
  expect(services.count("/self-service/logout")).toBe(1)
  expect(await page.evaluate(() => sessionStorage.getItem("user") ?? "")).not.toContain(USER_ID)
})

test("a sign-out of a session that is over already is a sign-out", async ({ page }) => {
  const services = await mockServices(page, {
    "/api/user/me": ME,
    "/sessions/whoami": WHOAMI_NONE,
    "/self-service/logout/browser": WHOAMI_NONE,
  })
  await page.goto("/")
  await expect(accountButton(page, /Kanade/)).toBeVisible()
  await services.answer("/api/user/me", ME_REFUSED)
  await signOutFromSidebar(page)
  await page.waitForURL(/\/user\/login$/)
})

test("an app's sign-out is not confirmed to it while this site is still signed in", async ({ page }) => {
  const accept = "/api/oauth2/logout/accept"
  const services = await mockServices(page, {
    "/api/user/me": ME,
    "/sessions/whoami": WHOAMI_ACTIVE,
    "/api/oauth2/logout": {
      status: 200,
      body: { status: 200, message: "ok", updatedData: { challenge: "e2e-challenge", client: { client_id: "bot", client_name: "Haruki Bot" } } },
    },
    [accept]: { status: 200, body: { status: 200, message: "ok", updatedData: { redirect_to: `${APP_ORIGIN}/cards` } } },
    "/self-service/logout/browser": DOWN,
    "/self-service/logout": { status: 204 },
  })
  await page.goto("/logout?logout_challenge=e2e-challenge")
  const confirm = page.locator("[data-oauth-page]").getByRole("button", { name: SIGN_OUT })
  await confirm.click()

  await expect(page.getByRole("alert")).toContainText("你仍处于登录状态")
  expect(services.count(accept)).toBe(0)

  await services.answer("/self-service/logout/browser", LOGOUT_FLOW)
  await services.answer("/api/user/me", ME_REFUSED)
  await services.answer("/sessions/whoami", WHOAMI_NONE)
  await confirm.click()
  await page.waitForURL(/\/cards/)
  expect(services.calls.indexOf("/self-service/logout")).toBeLessThan(services.calls.indexOf(accept))
  expect(services.count(accept)).toBe(1)
})

test.describe("a request refused as signed out", () => {
  const TICKETS = `/api/user/${USER_ID}/tickets`

  test("ends the session once when Kratos has none", async ({ page }) => {
    const services = await mockServices(page, { "/api/user/me": ME, "/sessions/whoami": WHOAMI_NONE, [TICKETS]: ME_REFUSED })
    await page.goto("/tickets")
    await page.waitForURL((url) => url.pathname === "/user/login" && url.searchParams.get("reason") === "session-expired")
    expect(new URL(page.url()).searchParams.get("redirect")).toBe("/tickets")
    // The list and its counters are refused together: one question for all of them.
    expect(services.count(TICKETS)).toBeGreaterThan(1)
    expect(services.count("/sessions/whoami")).toBe(1)
  })

  test("asks for the second factor when the session came to owe one", async ({ page }) => {
    await mockServices(page, { "/api/user/me": ME, "/sessions/whoami": WHOAMI_SECOND_FACTOR, [TICKETS]: ME_REFUSED })
    const flow = page.waitForRequest((request) => new URL(request.url()).pathname === "/self-service/login/browser")
    await page.goto("/tickets")
    const { searchParams } = new URL((await flow).url())
    expect(searchParams.get("aal")).toBe("aal2")
    expect(searchParams.get("return_to")).toContain("/tickets")
  })
})
