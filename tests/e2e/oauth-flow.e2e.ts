import { expect, test, type Page } from "@playwright/test"
import { signIn, visitSignedOut } from "./session"

// The pages an app sends people to for signing in and for permissions, with
// the answers of the backend and of Kratos mocked by path. The live backend
// says nothing about how recent a sign-in must be; the next one may.

const APP_ORIGIN = "http://127.0.0.1:4173"
const KRATOS_ORIGIN = "http://127.0.0.1:9"
const DONE = `${APP_ORIGIN}/e2e-app`
const LOGIN_PAGE = "/oauth2/login?login_challenge=login-1"
const CONSENT_PAGE = "/oauth2/consent?consent_challenge=consent-1"
const AFTER = "2026-12-22T05:00:00Z"
const OLD_SIGN_IN = "2026-12-20T00:00:00Z"
const NEW_SIGN_IN = "2026-12-22T05:00:30Z"

const LOGIN_REQUEST = {
  challenge: "login-1",
  skip: false,
  subject: "",
  request_url: "https://auth.example/oauth2/auth?client_id=web-client&prompt=login",
  client: { client_id: "web-client", client_name: "E2E App" },
}
const CONSENT_REQUEST = {
  challenge: "consent-1",
  skip: false,
  subject: "e2e-identity",
  request_url: `https://auth.example/oauth2/auth?${new URLSearchParams({ client_id: "web-client", state: "s", redirect_uri: "https://bot.example/callback" })}`,
  requested_scope: ["user:read"],
  requested_access_token_audience: [] as string[],
  client: { client_id: "web-client", client_name: "E2E App" },
}

interface Reply {
  status?: number
  body: unknown
  headers?: Record<string, string>
}
type Replies = Record<string, Reply | undefined>

const data = (updatedData: unknown): Reply => ({ body: { status: 200, message: "ok", updatedData } })
const refusal = (status: number, message: string, updatedData: unknown = null, headers = {}): Reply => ({
  status, body: { status, message, updatedData }, headers,
})
const whoami = (authenticatedAt: string): Reply => ({
  body: {
    id: "e2e-session",
    active: true,
    authenticated_at: authenticatedAt,
    authenticator_assurance_level: "aal1",
    identity: { id: "e2e-identity", traits: { name: "Kanade" }, metadata_public: { public_user_id: "oauth-e2e" } },
  },
})
const FRESH_LOGIN_REFUSAL: Reply = {
  status: 403,
  body: {
    status: 403,
    message: "this application asks you to sign in again",
    updatedData: { code: "fresh_login_required", fresh_login_after: AFTER },
  },
}

/** Answers the services by path (a test changes `replies` as it goes) and notes every call and page visited. */
async function openAs(page: Page, replies: Replies) {
  const calls: { path: string; body: unknown }[] = []
  const visited: string[] = []
  await page.addInitScript(() => {
    localStorage.setItem("settings", JSON.stringify({ locale: "zh-CN", theme: "light" }))
  })
  await page.route("**/*", (route) => {
    const request = route.request()
    const url = new URL(request.url())
    const isPage = request.isNavigationRequest() && request.frame() === page.mainFrame()
    if (isPage) {
      visited.push(request.url())
    }
    if (url.origin === APP_ORIGIN && url.pathname !== "/e2e-app") {
      return route.continue()
    }
    if (isPage) {
      return route.fulfill({ contentType: "text/html", body: "<!doctype html><title>elsewhere</title>" })
    }
    const reply = replies[url.pathname]
    if (!reply) {
      return route.abort()
    }
    calls.push({ path: url.pathname, body: request.postDataJSON() as unknown })
    return route.fulfill({ status: reply.status ?? 200, headers: reply.headers, contentType: "application/json", body: JSON.stringify(reply.body) })
  })
  await signIn(page, { userId: "oauth-e2e", name: "Kanade", gameAccountBindings: [] })
  return {
    visited,
    get order() { return calls.map((call) => call.path) },
    callsTo: (path: string) => calls.filter((call) => call.path === path),
  }
}

test.describe("an app asks who is signed in", () => {
  test("a backend that says nothing about the sign-in time passes the person on", async ({ page }) => {
    const services = await openAs(page, {
      "/sessions/whoami": whoami(OLD_SIGN_IN),
      "/api/oauth2/login": data(LOGIN_REQUEST),
      "/api/oauth2/login/accept": data({ redirect_to: DONE }),
    })

    await page.goto(LOGIN_PAGE)
    await page.waitForURL(DONE)
    expect(services.callsTo("/api/oauth2/login/accept")).toHaveLength(1)
  })

  test("an old session signs in again and comes back to the same request", async ({ page }) => {
    // Three documents one after another.
    test.slow()
    const replies: Replies = {
      "/sessions/whoami": whoami(OLD_SIGN_IN),
      "/api/oauth2/login": data({ ...LOGIN_REQUEST, fresh_login_required: true, fresh_login_after: AFTER }),
      "/api/oauth2/login/accept": data({ redirect_to: DONE }),
    }
    const services = await openAs(page, replies)

    await page.goto(LOGIN_PAGE)
    await expect(page.getByText("这个应用要求你重新登录一次")).toBeVisible()
    expect(services.callsTo("/api/oauth2/login/accept")).toHaveLength(0)

    await page.getByRole("button", { name: "重新登录" }).click()
    await page.waitForURL(/\/self-service\/login\/browser/)
    const kratos = new URL(page.url())
    expect(kratos.searchParams.get("refresh")).toBe("true")
    expect(kratos.searchParams.get("return_to")).toBe(`${APP_ORIGIN}${LOGIN_PAGE}`)

    replies["/sessions/whoami"] = whoami(NEW_SIGN_IN)
    await page.goto(kratos.searchParams.get("return_to") ?? "")
    await page.waitForURL(DONE)
    expect(services.callsTo("/api/oauth2/login/accept")).toHaveLength(1)
  })

  test("a sign-in page that expired still leads back to the app's request", async ({ page }) => {
    // What Kratos answers for a flow after its 10 minutes.
    const expired: Reply = {
      status: 410,
      body: {
        error: {
          id: "self_service_flow_expired",
          code: 410,
          details: {
            redirect_to: `${KRATOS_ORIGIN}/self-service/login/browser`,
            return_to: `${APP_ORIGIN}${LOGIN_PAGE}`,
          },
        },
      },
    }
    const replies: Replies = {
      "/sessions/whoami": whoami(OLD_SIGN_IN),
      "/self-service/login/flows": expired,
      "/api/oauth2/login": data({ ...LOGIN_REQUEST, fresh_login_required: true, fresh_login_after: AFTER }),
      "/api/oauth2/login/accept": data({ redirect_to: DONE }),
    }
    const services = await openAs(page, replies)

    await page.goto("/user/login?flow=expired-flow")
    await page.getByRole("button", { name: "重新开始" }).click()
    await expect(page.getByText("这个应用要求你重新登录一次")).toBeVisible()
    await expect(page).toHaveURL(`${APP_ORIGIN}${LOGIN_PAGE}`)
    expect(services.callsTo("/api/oauth2/login/accept")).toHaveLength(0)

    // Signed out meanwhile: the new sign-in carries the request along.
    await visitSignedOut(page)
    await page.goto("/user/login?flow=expired-flow")
    await page.getByRole("button", { name: "重新开始" }).click()
    await page.waitForURL(/\/self-service\/login\/browser/)
    const returnTo = new URL(new URL(page.url()).searchParams.get("return_to") ?? "")
    expect(returnTo.pathname).toBe("/oauth2/login")
    expect(returnTo.searchParams.get("login_challenge")).toBe("login-1")
  })

  test("a refused sign-in asks for a new one and never goes round by itself", async ({ page }) => {
    const replies: Replies = {
      // Kratos does not say when: only the backend can tell.
      "/sessions/whoami": whoami(""),
      "/api/oauth2/login": data({ ...LOGIN_REQUEST, fresh_login_required: true, fresh_login_after: AFTER }),
      "/api/oauth2/login/accept": FRESH_LOGIN_REFUSAL,
      "/api/oauth2/login/reject": data({ redirect_to: DONE }),
    }
    const services = await openAs(page, replies)

    await page.goto(LOGIN_PAGE)
    await expect(page.getByText("这个应用要求你重新登录一次")).toBeVisible()
    await expect(page.getByRole("button", { name: "重新登录" })).toBeEnabled()
    await expect(page.getByRole("alert")).toHaveCount(0)
    expect(services.callsTo("/api/oauth2/login/accept")).toHaveLength(1)
    expect(services.visited).toEqual([`${APP_ORIGIN}${LOGIN_PAGE}`])

    await page.getByRole("button", { name: "取消授权" }).click()
    await page.waitForURL(DONE)
    expect(services.callsTo("/api/oauth2/login/reject")[0]?.body).toMatchObject({ error: "access_denied" })
  })

  test("a silent request is answered without a page", async ({ page }) => {
    const services = await openAs(page, {
      "/sessions/whoami": whoami(OLD_SIGN_IN),
      "/api/oauth2/login": data({
        ...LOGIN_REQUEST,
        request_url: "https://auth.example/oauth2/auth?client_id=web-client&prompt=none&max_age=60",
        fresh_login_required: true,
        fresh_login_after: AFTER,
      }),
      "/api/oauth2/login/accept": data({ redirect_to: DONE }),
    })

    await page.goto(LOGIN_PAGE)
    await page.waitForURL(DONE)
    expect(services.callsTo("/api/oauth2/login/accept")).toHaveLength(1)
  })

  test("a sign-in that could not be checked is passed on with one more press", async ({ page }) => {
    const replies: Replies = {
      "/sessions/whoami": whoami(NEW_SIGN_IN),
      "/api/oauth2/login": data({ ...LOGIN_REQUEST, fresh_login_required: true, fresh_login_after: AFTER }),
      "/api/oauth2/login/accept": refusal(
        503,
        "cannot check the sign-in time right now, please try again later",
        { code: "fresh_login_check_unavailable" },
      ),
    }
    const services = await openAs(page, replies)

    await page.goto(LOGIN_PAGE)
    await expect(page.getByRole("alert")).toHaveText("暂时无法核对登录时间，请稍后重试")
    expect(services.callsTo("/api/oauth2/login/accept")).toHaveLength(1)

    replies["/api/oauth2/login/accept"] = data({ redirect_to: DONE })
    await page.getByRole("button", { name: "继续" }).click()
    await page.waitForURL(DONE)
  })

  test("asks for the request before it offers a sign-in", async ({ page }) => {
    const services = await openAs(page, { "/api/oauth2/login": data(LOGIN_REQUEST) })
    await visitSignedOut(page)

    await page.goto(LOGIN_PAGE)
    await expect(page.getByTestId("oauth-login-sign-in")).toBeVisible()
    expect(services.callsTo("/api/oauth2/login")).toHaveLength(1)
    expect(services.callsTo("/api/oauth2/login/accept")).toHaveLength(0)
  })

  test("a request that is too long sends the person back to the app", async ({ page }) => {
    const services = await openAs(page, {
      "/sessions/whoami": whoami(OLD_SIGN_IN),
      "/api/oauth2/login": refusal(400, "challenge is too long"),
    })

    await page.goto(LOGIN_PAGE)
    await expect(page.getByText("这个请求的地址太长，无法处理。请回到发起请求的应用重新开始。")).toBeVisible()
    await expect(page.getByRole("button", { name: "重试" })).toHaveCount(0)
    expect(services.callsTo("/api/oauth2/login")).toHaveLength(1)
  })

  test("a request that could not be read can be tried again", async ({ page }) => {
    const replies: Replies = {
      "/sessions/whoami": whoami(OLD_SIGN_IN),
      "/api/oauth2/login": { status: 503, body: { status: 503, message: "cannot check the sign-in time right now, please try again later" } },
      "/api/oauth2/login/accept": data({ redirect_to: DONE }),
    }
    await openAs(page, replies)

    await page.goto(LOGIN_PAGE)
    await expect(page.getByText("请求加载失败")).toBeVisible()
    await expect(page.getByText("暂时无法核对登录时间，请稍后重试")).toBeVisible()

    replies["/api/oauth2/login"] = data(LOGIN_REQUEST)
    await page.getByRole("button", { name: "重试" }).click()
    await page.waitForURL(DONE)
  })
})

test.describe("an app asks for permissions", () => {
  test("shows the client id and the website the person returns to", async ({ page }) => {
    const services = await openAs(page, {
      "/sessions/whoami": whoami(OLD_SIGN_IN),
      "/api/oauth2/consent": data(CONSENT_REQUEST),
      "/api/oauth2/consent/accept": data({ redirect_to: DONE }),
    })

    await page.goto(CONSENT_PAGE)
    const client = page.getByTestId("consent-client")
    await expect(client).toContainText("E2E App")
    await expect(client).toContainText("web-client")
    await expect(client.getByText("任何人都可以以此应用的名义发起请求")).toHaveCount(0)
    await expect(page.getByTestId("consent-return")).toContainText("bot.example")
    await expect(page.getByTestId("consent-audience")).toHaveCount(0)

    await page.getByRole("button", { name: "授权", exact: true }).dblclick()
    await page.waitForURL(DONE)
    expect(services.callsTo("/api/oauth2/consent/accept")).toHaveLength(1)
  })

  test("warns about a program on this device, a public client and an unknown permission", async ({ page }) => {
    await openAs(page, {
      "/sessions/whoami": whoami(OLD_SIGN_IN),
      "/api/oauth2/consent": data({
        ...CONSENT_REQUEST,
        request_url: `https://auth.example/oauth2/auth?${new URLSearchParams({ redirect_uri: "http://127.0.0.1:43829/oauth2/callback" })}`,
        requested_scope: ["user:read", "future:thing"],
        requested_access_token_audience: ["https://api.example"],
        client: { ...CONSENT_REQUEST.client, token_endpoint_auth_method: "none" },
      }),
    })

    await page.goto(CONSENT_PAGE)
    const client = page.getByTestId("consent-client")
    await expect(client.getByText("公开应用")).toBeVisible()
    await expect(client.getByText(/任何人都可以以此应用的名义发起请求/)).toBeVisible()
    await expect(page.getByTestId("consent-return")).toContainText("这台设备上的程序")
    await expect(page.getByTestId("consent-audience")).toContainText("https://api.example")
    await expect(page.locator("[data-scope='future:thing']")).toHaveAttribute("data-attention", "write")
    await expect(page.getByText("应用将能以你的身份提交数据，只在信任它时同意")).toBeVisible()
  })

  test("an address without a request shows nothing of what it claims", async ({ page }) => {
    await openAs(page, { "/sessions/whoami": whoami(OLD_SIGN_IN) })

    await page.goto(`/oauth2/consent?${new URLSearchParams({ client_id: "x", client_name: "Haruki Official", scope: "user:read", redirect_uri: "https://evil.example" })}`)
    await expect(page.getByText("无效的授权请求")).toBeVisible()
    await expect(page.getByText("Haruki Official")).toHaveCount(0)
    await expect(page.getByRole("button", { name: "授权", exact: true })).toHaveCount(0)
  })

  test("switching account signs out and repeats the app's request with prompt=login", async ({ page }) => {
    const services = await openAs(page, {
      "/sessions/whoami": whoami(OLD_SIGN_IN),
      "/api/oauth2/consent": data(CONSENT_REQUEST),
      "/self-service/logout/browser": { body: { logout_url: "http://127.0.0.1:9/self-service/logout?token=t" } },
      "/self-service/logout": { status: 200, body: {} },
    })

    await page.goto(CONSENT_PAGE)
    await page.getByRole("button", { name: "切换账号" }).click()
    await page.waitForURL(/auth\.example/)
    expect(services.callsTo("/self-service/logout")).toHaveLength(1)
    const restarted = new URL(page.url())
    expect(restarted.searchParams.get("prompt")).toBe("login")
    expect(restarted.searchParams.get("state")).toBe("s")
  })
})

for (const { name, url, load, answer, request, press, other } of [
  { name: "sign-in", url: LOGIN_PAGE, load: "/api/oauth2/login", answer: "/api/oauth2/login/accept", request: LOGIN_REQUEST, press: null, other: "取消授权" },
  { name: "consent", url: CONSENT_PAGE, load: "/api/oauth2/consent", answer: "/api/oauth2/consent/accept", request: CONSENT_REQUEST, press: "授权", other: "拒绝" },
]) {
  test(`the ${name} page sends no other answer before the wait is over`, async ({ page }) => {
    const services = await openAs(page, {
      "/sessions/whoami": whoami(OLD_SIGN_IN),
      [load]: data(request),
      [answer]: refusal(429, "too many requests", null, { "retry-after": "48", "access-control-expose-headers": "Retry-After" }),
    })
    await page.goto(url)
    // The sign-in page passes a signed-in person on by itself.
    if (press) await page.getByRole("button", { name: press }).click()
    await expect(page.getByRole("alert").filter({ hasText: "请在 48 秒后重试" })).toBeVisible()
    await expect(page.getByRole("button", { name: /秒后可重试/ })).toBeDisabled()
    await expect(page.getByRole("button", { name: other })).toBeDisabled()
    expect(services.callsTo(answer)).toHaveLength(1)
  })
}

test.describe("an app asks for a sign-out", () => {
  const LOGOUT_PAGE = "/logout?logout_challenge=logout-1"
  const LOGOUT_REQUEST = { challenge: "logout-1", subject: "e2e-identity", client: { client_id: "web-client", client_name: "E2E App" } }

  test("ends the session of this site before it answers the app", async ({ page }) => {
    const services = await openAs(page, {
      "/sessions/whoami": whoami(OLD_SIGN_IN),
      "/api/oauth2/logout": data(LOGOUT_REQUEST),
      "/api/oauth2/logout/accept": data({ redirect_to: DONE }),
      "/self-service/logout/browser": { body: { logout_url: `${KRATOS_ORIGIN}/self-service/logout?token=t` } },
      "/self-service/logout": { body: {} },
    })

    await page.goto(LOGOUT_PAGE)
    await page.getByRole("button", { name: "退出登录" }).click()
    await page.waitForURL(DONE)
    expect(services.order.filter((path) => path.includes("logout"))).toEqual([
      "/api/oauth2/logout", "/self-service/logout/browser", "/self-service/logout", "/api/oauth2/logout/accept",
    ])
  })

  test("a limit is waited for, not taken for a broken request", async ({ page }) => {
    const limited = (headers = {}) => refusal(429, "too many requests", { code: "rate_limited" }, { "retry-after": "48", ...headers })
    const replies: Replies = { "/sessions/whoami": whoami(OLD_SIGN_IN), "/api/oauth2/logout": limited() }
    const services = await openAs(page, replies)

    // The gateway does not expose the header: nobody can say how long.
    await page.goto(LOGOUT_PAGE)
    await expect(page.getByText("请求加载失败")).toBeVisible()
    await expect(page.getByText("操作太频繁，请稍等片刻后再试")).toBeVisible()
    expect(services.callsTo("/api/oauth2/logout")).toHaveLength(1)

    replies["/api/oauth2/logout"] = limited({ "access-control-expose-headers": "Retry-After" })
    await page.getByRole("button", { name: "重试" }).click()
    await expect(page.getByText(/操作太频繁，请在 48 秒后重试/)).toBeVisible()
    await expect(page.getByRole("button", { name: /秒后可重试/ })).toBeDisabled()
  })

  test("an answer that named its wait is held until then", async ({ page }) => {
    const replies: Replies = {
      "/sessions/whoami": whoami(OLD_SIGN_IN),
      "/api/oauth2/logout": data(LOGOUT_REQUEST),
      "/api/oauth2/logout/accept": refusal(429, "too many requests", { code: "rate_limited" }, {
        "retry-after": "3", "access-control-expose-headers": "Retry-After",
      }),
      "/self-service/logout/browser": { status: 401, body: { error: { code: 401 } } },
    }
    await openAs(page, replies)

    await page.goto(LOGOUT_PAGE)
    await page.getByRole("button", { name: "退出登录" }).click()
    await expect(page.getByRole("alert").filter({ hasText: "请在 3 秒后重试" })).toBeVisible()
    await expect(page.getByRole("button", { name: /秒后可重试/ })).toBeDisabled()
    // Staying signed in needs nothing from the service.
    await expect(page.getByRole("button", { name: "取消" })).toBeEnabled()

    replies["/api/oauth2/logout/accept"] = data({ redirect_to: DONE })
    await page.getByRole("button", { name: "退出登录" }).click()
    await page.waitForURL(DONE)
  })

  test("a refused answer can be given again", async ({ page }) => {
    const replies: Replies = {
      "/sessions/whoami": whoami(OLD_SIGN_IN),
      "/api/oauth2/logout": data(LOGOUT_REQUEST),
      "/api/oauth2/logout/accept": refusal(429, "too many requests", { code: "rate_limited" }),
      "/self-service/logout/browser": { status: 401, body: { error: { code: 401 } } },
    }
    await openAs(page, replies)

    await page.goto(LOGOUT_PAGE)
    await page.getByRole("button", { name: "退出登录" }).click()
    await expect(page.getByRole("alert").filter({ hasText: "操作太频繁" })).toBeVisible()
    replies["/api/oauth2/logout/accept"] = data({ redirect_to: DONE })
    await page.getByRole("button", { name: "退出登录" }).click()
    await page.waitForURL(DONE)
  })
})
