import { readFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"
import { expect, test, type Page, type Request } from "./test"

// Confirming the e-mail address: the backend mails the code and checks it. A
// person who signed in for the first time has no account until then, so the
// backend answers 401 while Kratos knows the session.
const FIXTURE_DIR = join(dirname(fileURLToPath(import.meta.url)), "fixtures", "kratos")
const SERVICES = "127.0.0.1:9"
const ADDRESS = "kanade@example.com"
const API = "/api/user/me/email-verification"
const CHALLENGE = "/oauth2/login?login_challenge=a%2Bb%3D&x=1"

interface Answer {
  status: number
  body: unknown
  headers?: Record<string, string>
}

const refusal = (status: number, message: string, retryAfter?: number): Answer => ({
  status,
  body: { status, message },
  headers: retryAfter === undefined ? {} : { "retry-after": String(retryAfter) },
})
const emailInfo = (email: string, verified: boolean): Answer => ({
  status: 200,
  body: { status: 200, message: "whatever it says", updatedData: { emailInfo: { email, verified } } },
})
const session = (email: string, verified: boolean): Answer => ({
  status: 200,
  body: {
    id: "session-1",
    active: true,
    authenticator_assurance_level: "aal1",
    identity: { id: "identity-1", traits: { email, name: "Kanade" }, verifiable_addresses: [{ value: email, verified }] },
  },
})
const CONFIRMED: Answer = {
  status: 200,
  body: { status: 200, message: "ok", updatedData: { userId: "user-1", name: "Kanade", emailInfo: { email: ADDRESS, verified: true } } },
}
const NO_SESSION = refusal(401, "No valid session credentials found in the request.")
const SECOND_FACTOR: Answer = { status: 403, body: { error: { id: "session_aal2_required" } } }
const NO_ACCOUNT = refusal(401, "invalid user session")

interface Services {
  me: Answer
  whoami: Answer
  send: Answer
  verify: Answer
  /** What Kratos answers for the flow in the address. */
  flow: Answer
}

/** A first sign-in with an address that waits for its confirmation; a test changes the answers as it goes. */
async function serve(page: Page, changes: Partial<Services> = {}) {
  const appOrigin = new URL(test.info().project.use.baseURL ?? "http://127.0.0.1:4173").origin
  const services: Services = {
    me: NO_ACCOUNT,
    whoami: session(ADDRESS, false),
    send: emailInfo(ADDRESS, false),
    verify: emailInfo(ADDRESS, true),
    flow: refusal(410, "Gone"),
    ...changes,
  }
  const sent: unknown[] = []
  const tried: unknown[] = []
  /** Every page of Kratos the browser was sent to. */
  const kratosPages: Request[] = []
  const headers = {
    "access-control-allow-origin": appOrigin,
    "access-control-allow-credentials": "true",
    "access-control-allow-headers": "content-type,x-request-id",
    "access-control-allow-methods": "GET,POST",
    "access-control-expose-headers": "retry-after",
  }
  await page.route("**/*", async (route) => {
    const request = route.request()
    const url = new URL(request.url())
    if (url.origin === appOrigin) return route.continue()
    if (url.host !== SERVICES) return route.abort()
    if (request.method() === "OPTIONS") return route.fulfill({ status: 204, headers })
    if (request.isNavigationRequest()) {
      kratosPages.push(request)
      return route.fulfill({ status: 200, contentType: "text/html", body: "<title>Kratos</title>" })
    }
    const answer = ({
      "/api/user/me": () => services.me,
      "/sessions/whoami": () => services.whoami,
      [`${API}/send`]: () => {
        sent.push(request.postDataJSON())
        return services.send
      },
      [`${API}/verify`]: () => {
        tried.push(request.postDataJSON())
        // What Kratos and the backend know from then on.
        if (services.verify.status === 200) {
          services.whoami = session(ADDRESS, true)
          services.me = CONFIRMED
        }
        return services.verify
      },
      "/self-service/verification/flows": () => services.flow,
    } as Record<string, () => Answer>)[url.pathname]?.()
    if (!answer) return route.abort()
    return route.fulfill({ status: answer.status, contentType: "application/json", headers: { ...headers, ...answer.headers }, body: JSON.stringify(answer.body) })
  })
  return { services, sent, tried, kratosPages }
}

const sendButton = (page: Page) => page.getByRole("button", { name: "发送验证码", exact: true })
const haveCode = (page: Page) => page.getByRole("button", { name: "我已经有验证码" })
const submitButton = (page: Page) => page.getByRole("button", { name: "提交验证" })
const codeField = (page: Page) => page.getByLabel("验证码", { exact: true })
const address = (page: Page) => page.getByTestId("verification-address")
const pathOf = (page: Page) => page.url().slice(new URL(page.url()).origin.length)

async function enterCode(page: Page, code: string) {
  await codeField(page).fill(code)
  await submitButton(page).click()
}

test("a first sign-in confirms the address and goes on where it was heading", async ({ page }) => {
  const { sent, tried, kratosPages } = await serve(page)
  await page.goto(CHALLENGE)
  await expect(address(page)).toHaveText(ADDRESS)
  expect(new URL(page.url()).pathname).toBe("/user/verification")
  expect(new URL(page.url()).searchParams.get("return_to")).toBe(CHALLENGE)
  // Neither the retries nor the notice of a failed sync.
  await expect(page.getByText("同步失败")).toHaveCount(0)

  // Nothing is mailed before it is asked for, not even by a reload.
  await page.reload()
  await expect(address(page)).toHaveText(ADDRESS)
  expect(sent).toHaveLength(0)

  await sendButton(page).click()
  await expect(page.getByRole("status").filter({ hasText: `验证码已发到 ${ADDRESS}，30 分钟内有效` })).toBeVisible()
  await expect(codeField(page)).toBeFocused()
  await expect(codeField(page)).toHaveAttribute("inputmode", "numeric")
  await expect(codeField(page)).toHaveAttribute("autocomplete", "one-time-code")
  expect(sent).toEqual([{}])

  await page.evaluate(() => Object.assign(window, { sameDocument: true }))
  await enterCode(page, "1234 5678")
  await expect.poll(() => pathOf(page)).toBe(CHALLENGE)
  expect(tried).toEqual([{ code: "12345678" }])
  // A document of its own: the app starts again, now with the account.
  expect(await page.evaluate(() => "sameDocument" in window)).toBe(false)
  expect(kratosPages).toHaveLength(0)
})

test("a public page leads there once and can be read afterwards", async ({ page }) => {
  await serve(page)
  await page.goto("/about")
  await expect(address(page)).toHaveText(ADDRESS)
  expect(new URL(page.url()).searchParams.get("return_to")).toBe("/about")
  await page.goBack().catch(() => null)
  await page.goto("/user/verification")
  await expect(address(page)).toHaveText(ADDRESS)
  await page.getByRole("link", { name: /工具箱|Haruki/ }).first().click()
  await expect.poll(() => pathOf(page)).toBe("/")
  await expect(address(page)).toHaveCount(0)
  await page.waitForTimeout(300)
  expect(pathOf(page)).toBe("/")
})

test("a code from an earlier mail works without a new one", async ({ page }) => {
  const { sent, tried } = await serve(page)
  await page.goto("/user/verification?return_to=/tos")
  await haveCode(page).click()
  await expect(page.getByText(`输入发到 ${ADDRESS} 的验证码`)).toBeVisible()

  await submitButton(page).click()
  await expect(page.getByRole("alert")).toHaveText("请填写此项")
  await enterCode(page, "123456")
  await expect(page.getByRole("alert")).toHaveText("验证码是 8 位数字")
  expect(tried).toHaveLength(0)

  await enterCode(page, "12345678")
  await expect.poll(() => pathOf(page)).toBe("/tos")
  expect(sent).toHaveLength(0)
})

test("a refused code stays at its field, and too many of them wait", async ({ page }) => {
  const { services, tried } = await serve(page, { verify: refusal(400, "invalid verification code") })
  await page.goto("/user/verification")
  await haveCode(page).click()
  await enterCode(page, "12345678")
  await expect(page.getByRole("alert")).toHaveText("验证码不正确。请检查后重新输入。")
  await expect(codeField(page)).toHaveValue("12345678")
  await codeField(page).fill("87654321")
  await expect(page.getByRole("alert")).toHaveCount(0)

  services.verify = refusal(400, "verification code expired or not found")
  await submitButton(page).click()
  await expect(page.getByRole("alert")).toHaveText("验证码无效或已过期。请重新获取验证码后再试。")

  services.verify = refusal(429, "too many verification attempts", 3500)
  await submitButton(page).click()
  await expect(page.getByRole("alert").filter({ hasText: "尝试次数太多，重新发送验证码也需要等待" })).toBeVisible()
  await expect(page.getByRole("button", { name: "59 分钟后可重试" })).toBeDisabled()

  // A new mail does not end the wait.
  await page.getByRole("button", { name: "重新发送验证码" }).click()
  await sendButton(page).click()
  await expect(page.getByRole("button", { name: /分钟后可重试/ })).toBeDisabled()
  expect(tried).toHaveLength(3)
})

test("too many mails: says how long and still takes a code", async ({ page }) => {
  const { sent } = await serve(page, { send: refusal(429, "too many verification emails requested", 480) })
  await page.goto("/user/verification")
  await sendButton(page).click()
  await expect(page.getByRole("alert")).toHaveText("发送太频繁，已收到的验证码仍然可以用")
  await expect(page.getByRole("button", { name: "8 分钟后可重试" })).toBeDisabled()
  expect(sent).toHaveLength(1)
  await haveCode(page).click()
  await enterCode(page, "12345678")
  await expect.poll(() => pathOf(page)).toBe("/")
})

for (const [answer, text] of [
  [refusal(503, "failed to send verification email"), "邮件没有发出，请稍后再试"],
  [refusal(422, "this mailbox does not accept our emails"), "邮件发不到这个邮箱，请检查地址或换一个"],
  [refusal(503, "captcha service unavailable"), "人机验证暂时不可用，请稍后再试"],
  [refusal(400, "captcha verify failed"), "人机验证未通过。请重新完成验证后再试。"],
] as const) {
  test(`says why no mail was sent: ${text}`, async ({ page }) => {
    await serve(page, { send: answer })
    await page.goto("/user/verification")
    await sendButton(page).click()
    await expect(page.getByRole("alert")).toHaveText(text)
    await expect(sendButton(page)).toBeEnabled()
    await expect(page.getByRole("button", { name: "邮箱写错了？" })).toBeVisible()
  })
}

/** Stays set for as long as the page is not loaded again. */
const markDocument = (page: Page) => page.evaluate(() => { document.documentElement.dataset.marked = "" })
const isMarked = (page: Page) => page.evaluate(() => document.documentElement.dataset.marked === "")

test("a confirmation that arrives after the page was left takes nobody away from the next one", async ({ page }) => {
  await serve(page)
  let answer: () => void = () => undefined
  const waiting = new Promise<void>((resolve) => { answer = resolve })
  await page.route(`**${API}/verify`, async (route) => {
    if (route.request().method() === "POST") await waiting
    await route.fallback()
  })
  await page.goto("/user/verification?return_to=/cards")
  await haveCode(page).click()
  const submitted = page.waitForRequest((request) => request.url().endsWith("/verify") && request.method() === "POST")
  await enterCode(page, "12345678")
  await submitted
  await page.getByRole("link", { name: /工具箱|Haruki/ }).first().click()
  await expect.poll(() => pathOf(page)).toBe("/")
  await markDocument(page)

  // The account, which the app started without, is there all the same.
  const account = page.waitForResponse((response) => response.url().endsWith("/api/user/me") && response.status() === 200)
  answer()
  await account
  await page.waitForTimeout(300)
  expect([pathOf(page), await isMarked(page)]).toEqual(["/", true])
})

test("a confirmation in one tab is enough for the others", async ({ context, page }) => {
  const reader = await context.newPage()
  const asked = await context.newPage()
  const others = [await serve(reader), await serve(asked)]
  await serve(page)
  await reader.goto("/user/verification")
  await expect(address(reader)).toHaveText(ADDRESS)
  await reader.getByRole("link", { name: /工具箱|Haruki/ }).first().click()
  await expect.poll(() => pathOf(reader)).toBe("/")
  await markDocument(reader)
  await asked.goto("/user/verification?return_to=/tos")
  await expect(address(asked)).toHaveText(ADDRESS)

  await page.goto("/user/verification?return_to=/about")
  await haveCode(page).click()
  for (const { services } of others) {
    services.whoami = session(ADDRESS, true)
    services.me = CONFIRMED
  }
  const account = reader.waitForResponse((response) => response.url().endsWith("/api/user/me") && response.status() === 200)
  await enterCode(page, "12345678")
  await expect.poll(() => pathOf(page)).toBe("/about")
  await expect.poll(() => pathOf(asked)).toBe("/tos")
  await account
  expect([pathOf(reader), await isMarked(reader)]).toEqual(["/", true])
})

test("an address that changed meanwhile starts over with the new one", async ({ page }) => {
  const { services } = await serve(page, { verify: refusal(409, "the email address has changed, please request a new code") })
  await page.goto("/user/verification")
  await haveCode(page).click()
  services.whoami = session("mafuyu@example.com", false)
  await enterCode(page, "12345678")
  await expect(page.getByRole("alert")).toHaveText("邮箱刚刚换过，请重新发送验证码")
  await expect(address(page)).toHaveText("mafuyu@example.com")
})

test("a wrong address is changed in the settings, which come back here", async ({ page }) => {
  const { kratosPages } = await serve(page)
  await page.goto(`/user/verification?return_to=${encodeURIComponent(CHALLENGE)}`)
  await page.getByRole("button", { name: "邮箱写错了？" }).click()
  await expect(page).toHaveTitle("Kratos")
  const started = new URL(kratosPages[0]!.url())
  expect(started.pathname).toBe("/self-service/settings/browser")
  const back = new URL(started.searchParams.get("return_to") ?? "")
  expect([back.pathname, back.searchParams.get("return_to"), back.searchParams.get("section")]).toEqual(["/user/verification", CHALLENGE, "profile"])
})

test("an address that is confirmed already goes straight on", async ({ page }) => {
  const { sent } = await serve(page, { whoami: session(ADDRESS, true), me: refusal(503, "unavailable") })
  await page.goto("/user/verification?return_to=/tos%3F_login_success%3D1")
  await expect.poll(() => pathOf(page)).toBe("/tos")
  expect(sent).toHaveLength(0)
})

test("a send that finds the address confirmed goes on as well", async ({ page }) => {
  await serve(page, { send: emailInfo(ADDRESS, true) })
  await page.goto("/user/verification?return_to=/tos")
  await sendButton(page).click()
  await expect.poll(() => pathOf(page)).toBe("/tos")
})

test("never leaves the site", async ({ page }) => {
  await serve(page)
  await page.goto(`/user/verification?return_to=${encodeURIComponent("https://evil.example/")}`)
  await haveCode(page).click()
  await enterCode(page, "12345678")
  await expect.poll(() => pathOf(page)).toBe("/")
})

test("nobody signed in: the sign-in page comes first and leads back", async ({ page }) => {
  const { kratosPages } = await serve(page, { whoami: NO_SESSION })
  await page.goto(`/user/verification?return_to=${encodeURIComponent(CHALLENGE)}`)
  await expect(page).toHaveTitle("Kratos")
  const started = new URL(kratosPages[0]!.url())
  expect(started.pathname).toBe("/self-service/login/browser")
  const back = new URL(started.searchParams.get("return_to") ?? "")
  expect([back.pathname, back.searchParams.get("return_to")]).toEqual(["/user/verification", CHALLENGE])
})

test("a session that owes its second factor passes it first", async ({ page }) => {
  const { kratosPages } = await serve(page, { whoami: SECOND_FACTOR })
  await page.goto("/user/verification?return_to=/tos")
  await expect(page).toHaveTitle("Kratos")
  const started = new URL(kratosPages[0]!.url())
  expect([started.pathname, started.searchParams.get("aal")]).toEqual(["/self-service/login/browser", "aal2"])
  expect(new URL(started.searchParams.get("return_to") ?? "").pathname).toBe("/user/verification")
})

test("a session that ended on the page leads to the sign-in page", async ({ page }) => {
  const { services, kratosPages } = await serve(page, { send: NO_ACCOUNT })
  await page.goto("/user/verification?return_to=/tos")
  await expect(sendButton(page)).toBeVisible()
  services.whoami = NO_SESSION
  await sendButton(page).click()
  await expect(page).toHaveTitle("Kratos")
  expect(new URL(kratosPages[0]!.url()).pathname).toBe("/self-service/login/browser")
})

test("an identity service that does not answer is asked again, not taken for signed out", async ({ page }) => {
  const { services, kratosPages } = await serve(page, { whoami: refusal(503, "unavailable") })
  await page.goto("/user/verification")
  await expect(page.getByText("暂时无法确认登录状态")).toBeVisible()
  services.whoami = session(ADDRESS, false)
  await page.getByRole("button", { name: "重试" }).click()
  await expect(address(page)).toHaveText(ADDRESS)
  expect(kratosPages).toHaveLength(0)
})

for (const status of [400, 403, 404, 410]) {
  test(`a flow that Kratos does not know any more (${status}) gives way to the backend's code`, async ({ page }) => {
    const { kratosPages } = await serve(page, { flow: refusal(status, "gone") })
    await page.goto("/user/verification?flow=e2e-flow&return_to=/tos")
    await expect(address(page)).toHaveText(ADDRESS)
    expect(pathOf(page)).toBe("/user/verification?return_to=/tos")
    expect(kratosPages).toHaveLength(0)
  })
}

test("an expired flow of a sign-up still says where it was heading", async ({ page }) => {
  await serve(page)
  await page.goto("/user/verification")
  const inner = `${new URL(page.url()).origin}/user/verification?return_to=${encodeURIComponent("/tos")}`
  await serve(page, { flow: { status: 410, body: { error: { id: "self_service_flow_expired", code: 410, details: { return_to: inner } } } } })
  await page.goto("/user/verification?flow=e2e-flow")
  await haveCode(page).click()
  await enterCode(page, "12345678")
  await expect.poll(() => pathOf(page)).toBe("/tos")
})

test("a flow of Kratos keeps its own form and asks the backend for nothing", async ({ page }) => {
  const flow = JSON.parse(readFileSync(join(FIXTURE_DIR, "verification-wrong-code.json"), "utf8")) as unknown
  const { services, sent } = await serve(page, { flow: refusal(503, "unavailable") })
  await page.goto("/user/verification?flow=e2e-flow")
  await expect(page.getByRole("alert")).toContainText("登录服务暂时无法连接，请稍后重试")
  services.flow = { status: 200, body: flow }
  await page.getByRole("button", { name: "重试" }).click()
  await expect(submitButton(page)).toBeVisible()
  await expect(address(page)).toHaveCount(0)
  expect(sent).toHaveLength(0)
})

test("an account whose owner changed the address stays usable", async ({ page }) => {
  const { services } = await serve(page, {
    me: { status: 200, body: { status: 200, message: "ok", updatedData: { userId: "user-1", name: "Kanade", emailInfo: { email: ADDRESS, verified: false } } } },
  })
  await page.goto("/user/settings")
  await page.getByRole("button", { name: "验证邮箱" }).click()
  await expect(address(page)).toHaveText(ADDRESS)
  expect(pathOf(page)).toBe("/user/verification?return_to=/user/settings")
  await haveCode(page).click()
  await enterCode(page, "12345678")
  await expect.poll(() => pathOf(page)).toBe("/user/settings")
  expect(services.whoami).toEqual(session(ADDRESS, true))
  await expect(page.getByRole("button", { name: "验证邮箱" })).toHaveCount(0)
})
