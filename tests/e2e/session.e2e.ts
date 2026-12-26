import { expect, test, type BrowserContext, type Page, type Route } from "./test"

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
 * while the page is open. What is not listed cannot be reached. Given the
 * browser context instead of a page, it answers all of its tabs.
 */
async function mockServices(page: Page | BrowserContext, answers: Record<string, Answer>) {
  const calls: string[] = []
  const documents: string[] = []
  page.on("request", (request) => {
    if (request.isNavigationRequest() && request.frame().parentFrame() === null) {
      documents.push(new URL(request.url()).pathname)
    }
  })
  await page.addInitScript(() => {
    // A new tab starts on about:blank, which has no storage.
    if (location.protocol !== "about:") {
      localStorage.setItem("settings", JSON.stringify({ locale: "zh-CN", theme: "light" }))
    }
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
    /** Path of every document that was loaded, in order. */
    documents,
    count: (path: string) => calls.filter((call) => call === path).length,
    /** Accepts the requests from now on without answering them. */
    hold: (...paths: string[]) => paths.forEach((path) => {
      answers[path] = null
    }),
    /** Answers from now on, the requests that are waiting included. */
    async answer(path: string, answer: Reply) {
      answers[path] = answer
      const routes = waiting.get(path) ?? []
      waiting.delete(path)
      await Promise.all(routes.map((route) => reply(route, answer)))
    },
  }
}

/** From now on Kratos and the backend know nobody. */
async function forgetSession(services: Awaited<ReturnType<typeof mockServices>>) {
  await services.answer("/api/user/me", ME_REFUSED)
  await services.answer("/sessions/whoami", WHOAMI_NONE)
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

  test("the sign-in page starts no flow either when Kratos answers after the page has opened", async ({ page }) => {
    const services = await mockServices(page, { "/api/user/me": null, "/sessions/whoami": null })
    await page.goto("/user/login?redirect=/tickets/new")
    // The guard waits four seconds, then the page asks Kratos itself.
    await expect(page.locator("[data-kratos-page]")).toBeVisible({ timeout: 10_000 })
    await services.answer("/sessions/whoami", WHOAMI_ACTIVE)

    await expect(page).toHaveURL(/\/tickets\/new$/)
    await expect(accountButton(page, /Kanade/)).toBeVisible()
    expect(services.documents).toEqual(["/user/login"])
    expect(services.count("/self-service/login/browser")).toBe(0)
  })

  test("the account this tab remembers is neither shown nor asked for", async ({ page }) => {
    const old = { userId: "old-account", name: "Mafuyu", iosUploadCode: "old-upload-code", gameAccountBindings: [{ server: "jp", userId: "1", verified: true }] }
    const services = await mockServices(page, { "/api/user/me": null, "/sessions/whoami": null })
    await page.addInitScript((user) => sessionStorage.setItem("user", JSON.stringify(user)), old)
    await page.goto("/upload-data?tab=ios")
    await expect(page.getByText("泄露后请重新生成")).toBeVisible()
    await expect(accountButton(page, CHECKING)).toBeDisabled()
    await expect(page.locator("#ios-upload-code")).toHaveCount(0)
    await expect(page.getByText(old.iosUploadCode)).toHaveCount(0)
    // Nor a button that would replace the code of whoever is signed in.
    await expect(page.getByRole("button", { name: "生成上传码" })).toHaveCount(0)

    await services.answer("/api/user/me", { status: 200, body: { status: 200, message: "ok", updatedData: { userId: USER_ID, name: "Kanade", role: "user", iosUploadCode: "my-upload-code" } } })
    await expect(page.locator("#ios-upload-code")).toHaveValue("my-upload-code")
    expect(services.calls.filter((path) => path.includes(old.userId))).toEqual([])
  })

  for (const { path, open } of [
    {
      path: "/about",
      open: async (page: Page) => {
        await page.getByRole("button", { name: "设置", exact: true }).click()
        await page.getByRole("dialog").locator("nav:visible").getByRole("button", { name: "用户数据", exact: true }).click()
        await expect(page.locator("#user-data-account-label")).toBeVisible()
      },
    },
    {
      path: "/rank-border",
      open: async (page: Page) => {
        await page.getByRole("button", { name: "定位", exact: true }).click()
        await expect(page.locator("#rank-toolbar-account-label")).toBeVisible()
      },
    },
  ]) {
    test(`the game accounts this tab remembers are not offered on ${path}`, async ({ page }) => {
      const bindings = (userId: string) => [{ server: "jp", userId, verified: true, isDefault: true }]
      const services = await mockServices(page, { "/api/user/me": null, "/sessions/whoami": null })
      await page.addInitScript((user) => sessionStorage.setItem("user", JSON.stringify(user)), { userId: "old-account", name: "Mafuyu", gameAccountBindings: bindings("7000000000000001") })
      await page.goto(path)
      await expect(accountButton(page, CHECKING)).toBeDisabled()
      await open(page)
      await expect(page.getByText("7000000000000001")).toHaveCount(0)
      // Nor does it say that the person has none.
      await expect(page.getByText("还没有绑定游戏账号")).toHaveCount(0)

      await services.answer("/api/user/me", { status: 200, body: { status: 200, message: "ok", updatedData: { userId: USER_ID, name: "Kanade", role: "user", gameAccountBindings: bindings("7000000000000002") } } })
      await expect(page.getByText("7000000000000002").first()).toBeVisible()
      expect(services.calls.filter((call) => call.includes("old-account"))).toEqual([])
    })
  }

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
  await forgetSession(services)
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

test("a session that owes its second factor can be signed out on /logout", async ({ page }) => {
  const services = await mockServices(page, {
    "/api/user/me": ME_REFUSED,
    "/sessions/whoami": WHOAMI_SECOND_FACTOR,
    "/self-service/logout/browser": LOGOUT_FLOW,
    "/self-service/logout": { status: 204 },
  })
  await page.goto("/logout")
  const signOut = page.locator("[data-oauth-page]").getByRole("button", { name: SIGN_OUT })
  await expect(signOut).toBeVisible()
  await expect(page.getByText("你当前没有登录")).toHaveCount(0)

  await services.answer("/sessions/whoami", WHOAMI_NONE)
  await signOut.click()
  await page.waitForURL(/\/user\/login$/)
  expect(services.count("/self-service/logout")).toBe(1)
})

test("a session that a ban could not end can be signed out on /logout", async ({ page }) => {
  const services = await mockServices(page, {
    "/api/user/me": { status: 403, body: { status: 403, message: "Your account has been banned" } },
    "/sessions/whoami": WHOAMI_ACTIVE,
    "/self-service/logout/browser": DOWN,
    "/self-service/logout": { status: 204 },
  })
  await page.goto("/logout")
  await expect(page.getByText("账号已被封禁", { exact: true })).toBeVisible()
  const signOut = page.locator("[data-oauth-page]").getByRole("button", { name: SIGN_OUT })
  await expect(signOut).toBeVisible()
  await expect(page.getByText("你当前没有登录")).toHaveCount(0)

  await services.answer("/self-service/logout/browser", LOGOUT_FLOW)
  await forgetSession(services)
  await signOut.click()
  await page.waitForURL(/\/user\/login$/)
  expect(services.count("/self-service/logout")).toBe(1)
})

test("an address whose account is not linked says so on every page, asks no further and can sign out", async ({ page }) => {
  const services = await mockServices(page, {
    "/api/user/me": { status: 403, body: { status: 403, message: "an account with this email address exists but is not linked to this sign-in, please contact an administrator" } },
    "/sessions/whoami": WHOAMI_ACTIVE,
    "/self-service/logout/browser": LOGOUT_FLOW,
    "/self-service/logout": { status: 204 },
  })
  await page.goto("/")
  const notice = page.getByTestId("unlinked-email-notice")
  await expect(notice).toContainText("这个邮箱已有 Haruki 工具箱账号，但还没有和你现在的登录方式关联")
  await expect(notice.getByRole("link")).toHaveAttribute("href", /^mailto:/)
  await expect(accountButton(page, /Kanade/)).toBeVisible()

  // The first retry of a sync that failed for another reason comes after a second.
  const tries = services.count("/api/user/me")
  await page.waitForTimeout(2500)
  expect(services.count("/api/user/me")).toBe(tries)
  await expect(page.locator("[data-sonner-toast]")).toHaveCount(0)

  await page.getByRole("link", { name: "关于", exact: true }).first().click()
  await expect(page).toHaveURL(/\/about$/)
  await expect(notice).toBeVisible()

  await forgetSession(services)
  await notice.getByRole("button", { name: SIGN_OUT }).click()
  await page.waitForURL(/\/user\/login$/)
  await expect(notice).toHaveCount(0)
  expect(services.count("/self-service/logout")).toBe(1)
})

test("a new upload code is not offered while nobody knows whether there is one", async ({ page }) => {
  const services = await mockServices(page, { "/api/user/me": DOWN, "/sessions/whoami": WHOAMI_ACTIVE })
  await page.goto("/upload-data?tab=ios")
  const failed = page.getByText("没能读取你的上传码")
  // The app tries three more times by itself.
  await expect(failed).toBeVisible({ timeout: 30_000 })
  const generate = page.getByRole("button", { name: "生成上传码" })
  await expect(generate).toHaveCount(0)

  const retry = page.locator("[role=alert]", { has: failed }).getByRole("button", { name: "重试" })
  const tries = services.count("/api/user/me")
  await retry.click()
  await expect.poll(() => services.count("/api/user/me")).toBeGreaterThan(tries)
  await expect(failed).toBeVisible()
  await expect(generate).toHaveCount(0)

  await services.answer("/api/user/me", ME)
  await retry.click()
  await expect(generate).toBeVisible()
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
  await forgetSession(services)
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

test.describe("the reason of a ban stays on screen when the first page needs an account", () => {
  const BANNED: Reply = { status: 403, body: { status: 403, message: "Your account has been banned: spam" } }

  async function expectReason(page: Page, services: Awaited<ReturnType<typeof mockServices>>) {
    await expect(page.getByText("封禁原因：spam")).toBeVisible()
    await expect(page).toHaveURL(`${APP_ORIGIN}/`)
    await expect(accountButton(page, /未登录/)).toBeVisible()
    expect(services.documents).toEqual(["/tickets"])
    expect(services.count("/self-service/login/browser")).toBe(0)
  }

  test("and the backend answers at once", async ({ page }) => {
    const services = await mockServices(page, {
      "/api/user/me": BANNED,
      "/sessions/whoami": WHOAMI_NONE,
      "/self-service/logout/browser": LOGOUT_FLOW,
      "/self-service/logout": { status: 204 },
    })
    await page.goto("/tickets")
    await expectReason(page, services)
    expect(services.count("/self-service/logout")).toBe(1)
  })

  test("and Kratos says first that there is no session, then takes its time to end it", async ({ page }) => {
    const services = await mockServices(page, { "/api/user/me": null, "/sessions/whoami": WHOAMI_NONE, "/self-service/logout/browser": null })
    const whoami = page.waitForResponse((response) => new URL(response.url()).pathname === "/sessions/whoami")
    await page.goto("/tickets")
    await whoami
    await services.answer("/api/user/me", BANNED)
    await expectReason(page, services)
  })
})

test.describe("two tabs", () => {
  const PLAYER = "7486864123456789"
  const PROFILE = `/api/user/${USER_ID}/game-account/jp/${PLAYER}/profile`
  const SUITE = `/api/user/${USER_ID}/game-account/jp/${PLAYER}/suite`
  const signedInWithPlayer = (userId: string, name: string): Reply => ({
    status: 200,
    body: { status: 200, message: "ok", updatedData: { userId, name, role: "user", gameAccountBindings: [{ server: "jp", userId: PLAYER, verified: true, isDefault: true }] } },
  })
  const PROFILE_DATA: Reply = { status: 200, body: { user: { userId: PLAYER } } }
  const SUITE_DATA: Reply = {
    status: 200,
    body: {
      upload_time: 1_762_300_800, userGamedata: {}, userAreas: [], userCards: [], userChallengeLiveSoloResults: [], userCharacters: [], userDecks: [], userHonors: [],
      userMysekaiCanvases: [], userMysekaiFixtureGameCharacterPerformanceBonuses: [], userMysekaiGates: [],
    },
  }

  /** The keys of all records the browser keeps about the player, whichever database they are in. */
  const recordsOfPlayer = (page: Page) => page.evaluate(async (player) => {
    const finished = <T>(request: IDBRequest<T>) => new Promise<T>((resolve, reject) => {
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error)
    })
    const keys: string[] = []
    for (const { name } of await indexedDB.databases()) {
      const db = await finished(indexedDB.open(name!))
      for (const store of db.objectStoreNames) {
        keys.push(...(await finished(db.transaction(store).objectStore(store).getAllKeys())).map(String))
      }
      db.close()
    }
    return keys.filter((key) => key.includes(player))
  }, PLAYER)

  test("a sign-out in one reaches the other and deletes the game data of both", async ({ context, page }) => {
    const services = await mockServices(context, {
      "/api/user/me": signedInWithPlayer(USER_ID, "Kanade"),
      "/sessions/whoami": WHOAMI_ACTIVE,
      "/self-service/logout/browser": LOGOUT_FLOW,
      "/self-service/logout": { status: 204 },
      [PROFILE]: PROFILE_DATA,
      [SUITE]: SUITE_DATA,
    })
    await page.goto("/about")
    await expect(accountButton(page, /Kanade/)).toBeVisible()
    await expect.poll(() => recordsOfPlayer(page)).toHaveLength(2)

    // The other tab reads the same data again, and the answers take their time.
    services.hold(PROFILE, SUITE)
    const other = await context.newPage()
    await other.goto("/about")
    await expect(accountButton(other, /Kanade/)).toBeVisible()
    await expect.poll(() => services.count(PROFILE) + services.count(SUITE)).toBe(4)

    await forgetSession(services)
    await signOutFromSidebar(page)
    await expect(accountButton(other, /未登录/)).toBeVisible()
    await expect.poll(() => recordsOfPlayer(other)).toEqual([])

    await services.answer(PROFILE, PROFILE_DATA)
    await services.answer(SUITE, SUITE_DATA)
    // Time enough to store them, if anything still wanted to.
    await other.evaluate(() => new Promise((resolve) => setTimeout(resolve, 300)))
    expect(await recordsOfPlayer(other)).toEqual([])
  })

  test("an upload code that arrives after somebody else signed in is not shown to them", async ({ context, page }) => {
    const generate = `/api/user/${USER_ID}/ios/generate-upload-code`
    const services = await mockServices(context, {
      "/api/user/me": ME,
      "/sessions/whoami": WHOAMI_ACTIVE,
      "/self-service/logout/browser": LOGOUT_FLOW,
      "/self-service/logout": { status: 204 },
      [generate]: null,
    })
    await page.goto("/upload-data?tab=ios")
    const button = page.getByRole("button", { name: "生成上传码" })
    await button.click()
    await expect.poll(() => services.count(generate)).toBe(1)

    const other = await context.newPage()
    await other.goto("/about")
    await expect(accountButton(other, /Kanade/)).toBeVisible()
    await forgetSession(services)
    await signOutFromSidebar(other)
    await expect(accountButton(page, /未登录/)).toBeVisible()
    await services.answer("/api/user/me", { status: 200, body: { status: 200, message: "ok", updatedData: { userId: "session-e2e-2", name: "Mafuyu", role: "user" } } })
    await (await context.newPage()).goto("/about")
    await expect(accountButton(page, /Mafuyu/)).toBeVisible()

    await services.answer(generate, { status: 200, body: { status: 200, message: "ok", updatedData: "code-of-kanade" } })
    await expect(button).toBeEnabled()
    await expect(page.locator("#ios-upload-code")).toHaveCount(0)
    expect(await page.evaluate(() => sessionStorage.getItem("user"))).not.toContain("code-of-kanade")
  })

  test("somebody else's sign-in in one starts the other over as that account", async ({ context, page }) => {
    const services = await mockServices(context, { "/api/user/me": ME, "/sessions/whoami": WHOAMI_ACTIVE })
    await page.goto("/about")
    await expect(accountButton(page, /Kanade/)).toBeVisible()

    await services.answer("/api/user/me", { status: 200, body: { status: 200, message: "ok", updatedData: { userId: "session-e2e-2", name: "Mafuyu", role: "user" } } })
    const other = await context.newPage()
    await other.goto("/")
    await expect(accountButton(other, /Mafuyu/)).toBeVisible()

    await expect(accountButton(page, /Mafuyu/)).toBeVisible()
    await expect(page).toHaveURL(/\/about$/)
    expect(services.documents).toEqual(["/about", "/", "/about"])
  })

  test("a setting changed in one is taken over by the other", async ({ context, page }) => {
    await mockServices(context, { "/api/user/me": ME, "/sessions/whoami": WHOAMI_ACTIVE })
    await page.goto("/about")
    const other = await context.newPage()
    await other.goto("/about")
    await expect(other.locator("html")).not.toHaveClass(/dark/)

    await page.getByRole("button", { name: "设置", exact: true }).click()
    await page.getByRole("combobox", { name: "外观主题" }).click()
    await page.getByRole("option", { name: "深色", exact: true }).click()
    await expect(page.locator("html")).toHaveClass(/dark/)
    await expect(other.locator("html")).toHaveClass(/dark/)
  })
})
