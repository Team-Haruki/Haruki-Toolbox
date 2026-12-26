import { readFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"
import { expect, test, type Page, type Request } from "./test"

// Account recovery: the page asks the backend for the mail, and the mail's
// link opens it again with a flow that takes the code. Kratos itself is never
// asked for a mail.
const FIXTURE_DIR = join(dirname(fileURLToPath(import.meta.url)), "fixtures", "kratos")
const SERVICES = "127.0.0.1:9"
const SEND_PATH = "/api/user/reset-password/send"
const LINK = "/user/recovery?flow=e2e-flow"
const SENT = "如果 kanade@example.com 有账号，邮件已经在路上。请在 30 分钟内打开邮件里的链接。"

interface Answer {
  status: number
  body: unknown
}

const flow = (name: string): Answer => ({ status: 200, body: JSON.parse(readFileSync(join(FIXTURE_DIR, `${name}.json`), "utf8")) })
const refusal = (status: number, message: string): Answer => ({ status, body: { status, message } })
const ACCEPTED = refusal(200, "If an account uses this address, a recovery email is on its way")

interface Services {
  /** What Kratos answers for the flow in the address. */
  flow?: () => Answer
  send?: () => Answer | Promise<Answer>
}

/** Answers Kratos and the backend; returns every request that asked for a mail or started a flow. */
async function serve(page: Page, services: Services) {
  const appOrigin = new URL(test.info().project.use.baseURL ?? "http://127.0.0.1:4173").origin
  const sent: unknown[] = []
  const kratosForms: Request[] = []
  await page.route("**/*", async (route) => {
    const request = route.request()
    const url = new URL(request.url())
    if (url.origin === appOrigin) {
      return route.continue()
    }
    const headers = {
      "access-control-allow-origin": appOrigin,
      "access-control-allow-credentials": "true",
      "access-control-allow-headers": "content-type,x-request-id",
      "access-control-allow-methods": "POST",
    }
    if (url.host === SERVICES && url.pathname === SEND_PATH) {
      if (request.method() === "OPTIONS") {
        return route.fulfill({ status: 204, headers })
      }
      sent.push(request.postDataJSON())
      const answer = await (services.send?.() ?? ACCEPTED)
      return route.fulfill({ status: answer.status, contentType: "application/json", headers, body: JSON.stringify(answer.body) })
    }
    if (url.host === SERVICES && url.pathname === "/self-service/recovery/flows" && services.flow) {
      const answer = services.flow()
      return route.fulfill({ status: answer.status, contentType: "application/json", headers, body: JSON.stringify(answer.body) })
    }
    if (url.host === SERVICES && url.pathname.startsWith("/self-service/recovery")) {
      kratosForms.push(request)
      return route.fulfill({ status: 200, contentType: "text/html", body: "Kratos" })
    }
    return route.abort()
  })
  return { sent, kratosForms }
}

const emailField = (page: Page) => page.getByLabel("邮箱", { exact: true })
const sendButton = (page: Page) => page.getByRole("button", { name: "发送邮件", exact: true })
const codeField = (page: Page) => page.getByLabel("验证码", { exact: true })

test("asks the backend for the mail and never starts a flow at Kratos", async ({ page }) => {
  const { sent, kratosForms } = await serve(page, {})
  await page.goto("/user/recovery")
  await emailField(page).fill("  kanade@example.com ")
  await sendButton(page).click()

  await expect(page.getByRole("status").filter({ hasText: SENT })).toBeVisible()
  await expect(emailField(page)).toHaveCount(0)
  expect(sent).toEqual([{ email: "kanade@example.com" }])
  expect(page.url()).not.toContain("kanade")

  // Another try keeps the address, to correct it or to send again.
  await page.getByRole("button", { name: "重新发送" }).click()
  await expect(emailField(page)).toHaveValue(/kanade@example\.com/)
  await sendButton(page).click()
  await expect(page.getByText(SENT)).toBeVisible()
  expect(sent).toHaveLength(2)
  expect(kratosForms).toHaveLength(0)
})

test("sends one mail however often the button is pressed", async ({ page }) => {
  let answer = () => {}
  const held = new Promise<void>((resolve) => {
    answer = resolve
  })
  const { sent } = await serve(page, { send: () => held.then(() => ACCEPTED) })
  await page.goto("/user/recovery")
  await emailField(page).fill("kanade@example.com")
  await sendButton(page).dblclick()
  await emailField(page).press("Enter")
  await expect(sendButton(page)).toBeDisabled()
  answer()
  await expect(page.getByText(SENT)).toBeVisible()
  expect(sent).toHaveLength(1)
})

test("checks the address before it asks", async ({ page }) => {
  const { sent } = await serve(page, {})
  await page.goto("/user/recovery")
  await sendButton(page).click()
  await expect(page.getByRole("alert")).toHaveText("请填写此项")
  await emailField(page).fill("kanade")
  await expect(page.getByRole("alert")).toHaveCount(0)
  await sendButton(page).click()
  await expect(page.getByRole("alert")).toHaveText("邮箱格式不正确，请检查后重新填写")
  expect(sent).toHaveLength(0)

  // An unusual address is the backend's to judge.
  await emailField(page).fill("kanade@localhost")
  await sendButton(page).click()
  await expect(page.getByText("如果 kanade@localhost 有账号")).toBeVisible()
  expect(sent).toEqual([{ email: "kanade@localhost" }])
})

for (const [answer, text] of [
  [refusal(429, "too many recovery emails requested"), "请使用已收到的邮件，或最多等 10 分钟再试"],
  [refusal(400, "captcha verify failed"), "人机验证未通过。请重新完成验证后再试。"],
  [refusal(503, "recovery service unavailable"), "服务器暂时不可用，请稍后重试（错误码 503）"],
] as const) {
  test(`says why no mail was sent: ${answer.status}`, async ({ page }) => {
    const { sent } = await serve(page, { send: () => answer })
    await page.goto("/user/recovery")
    await emailField(page).fill("kanade@example.com")
    await sendButton(page).click()
    await expect(page.getByRole("alert")).toHaveText(text)
    await expect(sendButton(page)).toBeEnabled()
    expect(sent).toHaveLength(1)
  })
}

test("the link of the mail takes the code and posts nothing else", async ({ page }) => {
  const { kratosForms } = await serve(page, { flow: () => flow("recovery-mailed") })
  await page.goto(LINK)
  await expect(codeField(page)).toBeFocused()
  await expect(emailField(page)).toHaveCount(0)
  await page.getByRole("button", { name: "验证", exact: true }).click()
  await expect(page.getByRole("alert")).toHaveText("请填写此项")

  await codeField(page).fill("123456")
  await page.getByRole("button", { name: "验证", exact: true }).click()
  await expect.poll(() => kratosForms.length).toBe(1)
  expect(kratosForms[0]!.method()).toBe("POST")
  expect(kratosForms[0]!.postData()).toBe("code=123456&method=code")
})

test("the button waits with the person while the code is on its way", async ({ page }) => {
  await serve(page, { flow: () => flow("recovery-mailed") })
  let answer = () => {}
  const held = new Promise<void>((resolve) => {
    answer = resolve
  })
  const bodies: Array<string | null> = []
  await page.route("**/self-service/recovery?*", async (route) => {
    bodies.push(route.request().postData())
    await held
    await route.fulfill({ status: 200, contentType: "text/html", body: "<title>posted</title>" })
  })
  // Locators wait for the navigation to end, so the page itself reports what it shows until then.
  const seen: string[] = []
  await page.exposeFunction("report", (text: string) => seen.push(text))
  await page.goto(LINK)
  await codeField(page).fill("123456")
  await page.evaluate(() => {
    const button = document.querySelector<HTMLButtonElement>("button[data-kratos-submit]")!
    const { report } = window as unknown as { report: (text: string) => void }
    new MutationObserver(() => {
      if (button.disabled) {
        report(document.querySelector("form [role=status]")?.textContent ?? "")
        button.form!.requestSubmit()
      }
    }).observe(button, { attributes: true })
    button.click()
  })
  await expect.poll(() => seen).toEqual(["最多需要 15 秒"])
  answer()
  await expect(page).toHaveTitle("posted")
  expect(bodies).toEqual(["code=123456&method=code"])
})

for (const [id, text] of [
  [4990002, "找回没有完成：验证码不是在本站的页面提交的。请打开邮件里的链接，在打开的页面输入验证码。"],
  [4990003, "找回没有完成，你还没有登录。请等几分钟，再重新发送邮件。"],
] as const) {
  test(`says in its own words why a recovery did not finish: ${id}`, async ({ page }) => {
    const answer = flow("recovery-not-accepted") as { status: number; body: { ui: { messages: unknown[] } } }
    answer.body.ui.messages = [{ id, type: "error", text: "后端的文字" }]
    await serve(page, { flow: () => answer })
    await page.goto(LINK)
    await expect(page.getByRole("alert")).toHaveText(text)
    await expect(emailField(page)).toBeVisible()
  })
}

test("a code form asks for a new mail on the page, not at Kratos", async ({ page }) => {
  const { sent, kratosForms } = await serve(page, { flow: () => flow("recovery-sent-email") })
  await page.goto(LINK)
  await expect(codeField(page)).toBeVisible()
  await expect(page.getByRole("button", { name: /重新发送/ })).toHaveCount(0)
  await page.getByRole("link", { name: "重新发送邮件" }).click()
  await expect(page).toHaveURL(/\/user\/recovery$/)
  // Nothing of the flow that was left stays on the page.
  await expect(page.getByText("找回密码验证码已发送")).toHaveCount(0)
  await emailField(page).fill("kanade@example.com")
  await sendButton(page).click()
  await expect(page.getByText(SENT)).toBeVisible()
  expect(sent).toHaveLength(1)
  expect(kratosForms).toHaveLength(0)
})

for (const [name, answer, text] of [
  ["a code that is not accepted", flow("recovery-not-accepted"), /这个验证码不能用来找回账号/],
  ["a flow that Kratos replaced", flow("recovery-expired"), /找回密码页面停留时间过长/],
  ["too many wrong codes", flow("recovery-too-many-attempts"), /尝试次数过多/],
  ["a link that was used", flow("recovery-mailed-used"), /这个链接已经用过了/],
  ["an expired link", refusal(410, "Gone"), /链接已失效/],
  ["an unknown link", refusal(404, "Not Found"), /链接已失效/],
] as const) {
  test(`${name}: says so and offers a new mail`, async ({ page }) => {
    const { sent, kratosForms } = await serve(page, { flow: () => answer })
    await page.goto(LINK)
    await expect(page.getByRole("alert")).toHaveText(text)
    await expect(codeField(page)).toHaveCount(0)
    await emailField(page).fill("kanade@example.com")
    await sendButton(page).click()
    await expect(page.getByText(SENT)).toBeVisible()
    expect(sent).toHaveLength(1)
    expect(kratosForms).toHaveLength(0)
  })
}

test("a link that could not be read is read again, not given up", async ({ page }) => {
  let down = true
  await serve(page, { flow: () => down ? refusal(503, "unavailable") : flow("recovery-mailed") })
  await page.goto(LINK)
  await expect(page.getByRole("alert")).toContainText("登录服务暂时无法连接，请稍后重试")
  await expect(emailField(page)).toHaveCount(0)
  down = false
  await page.getByRole("button", { name: "重试" }).click()
  await expect(codeField(page)).toBeVisible()
})
