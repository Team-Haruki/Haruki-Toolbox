import { expect, test, type Page } from "./test"
import { signIn } from "./session"

// The runtime switch for the OAuth2 device flow on the system config page,
// against a mocked backend. GET /api/admin/config/runtime reports the
// effective switch value once the backend knows it; before that the member is
// missing, which the page shows as off. A switch is changed with a PUT that
// carries only that member, behind the same confirmation as the editor.
const APP_HOST = "127.0.0.1:4173"
const CONFIG_PATH = "/api/admin/config"
const ADMIN_USER_ID = "admin-1"
const REAUTH_PATH = "/api/admin/me/reauth"
const ADMIN_PASSWORD = "correct horse battery staple"

// Backend side of RequireRecentAdminReauth: the guarded PUT answers 403
// "reauthentication required" until POST /api/admin/me/reauth succeeds.
type ReauthState = {
  required: boolean
  /** Too many wrong passwords: the wait in seconds, `null` when the page may not read it. */
  limited?: number | null
}

type ApiCall = {
  method: string
  path: string
  body: unknown
}

async function openSystemConfig(
  page: Page,
  runtime: { current: Record<string, unknown> },
  applyPut: (body: Record<string, unknown>) => void,
  reauth: ReauthState = { required: false },
  // The public API allowlist: GET reports it, PUT replaces it and answers with what was stored.
  apiKeys: { current: string[] } = { current: [] },
) {
  const calls: ApiCall[] = []
  await page.route("**/*", (route) => {
    const request = route.request()
    const url = new URL(request.url())
    if (url.host === APP_HOST) {
      return route.continue()
    }
    const reply = (updatedData: unknown) => route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ status: 200, message: "success", updatedData }),
    })
    if (url.pathname === `/api/user/${ADMIN_USER_ID}/get-settings`) {
      return reply({ userId: ADMIN_USER_ID, name: "Super admin", role: "super_admin" })
    }
    const fail = (status: number, message: string) => route.fulfill({
      status,
      contentType: "application/json",
      body: JSON.stringify({ status, message }),
    })
    if (url.pathname === REAUTH_PATH && request.method() === "POST") {
      const body = request.postDataJSON() as { password?: string }
      calls.push({ method: "POST", path: REAUTH_PATH, body: { passwordMatches: body.password === ADMIN_PASSWORD } })
      if (reauth.limited !== undefined) {
        return route.fulfill({
          status: 429,
          contentType: "application/json",
          headers: {
            "access-control-allow-origin": `http://${APP_HOST}`,
            "access-control-allow-credentials": "true",
            ...(reauth.limited === null ? {} : { "access-control-expose-headers": "Retry-After", "retry-after": String(reauth.limited) }),
          },
          body: JSON.stringify({ status: 429, message: "too many password attempts, please try again later" }),
        })
      }
      if (body.password !== ADMIN_PASSWORD) {
        return fail(403, "password mismatch")
      }
      reauth.required = false
      return reply({ reauthenticatedAt: "2026-10-07T00:00:00Z" })
    }
    if (!url.pathname.startsWith(CONFIG_PATH)) {
      return route.abort()
    }
    const call: ApiCall = { method: request.method(), path: url.pathname, body: request.postDataJSON() }
    calls.push(call)
    if (call.path === `${CONFIG_PATH}/public-api-keys`) {
      if (call.method === "PUT") {
        if (reauth.required) {
          return fail(403, "reauthentication required")
        }
        apiKeys.current = (call.body as { publicApiAllowedKeys: string[] }).publicApiAllowedKeys
      }
      return reply({ publicApiAllowedKeys: apiKeys.current })
    }
    if (call.path === `${CONFIG_PATH}/runtime` && call.method === "GET") {
      return reply(runtime.current)
    }
    if (call.path === `${CONFIG_PATH}/runtime` && call.method === "PUT") {
      if (reauth.required) {
        return fail(403, "reauthentication required")
      }
      applyPut(call.body as Record<string, unknown>)
      return reply(null)
    }
    return route.abort()
  })
  await signIn(page, {
    name: "Super admin",
    userId: ADMIN_USER_ID,
    role: "super_admin",
  })

  await page.goto("/admin/config")
  return calls
}

function deviceFlowSwitch(page: Page) {
  return page.getByRole("switch", { name: /OAuth2 设备授权|OAuth2 device authorization/ })
}

test.describe("admin runtime switches", () => {
  test.describe.configure({ timeout: 60_000 })

  test("shows a missing device flow switch as off and turns it on", async ({ page }) => {
    // A backend snapshot without the member: the gate is closed.
    const runtime = { current: { publicApiAllowedKeys: [], webhookEnabled: true } as Record<string, unknown> }
    const calls = await openSystemConfig(page, runtime, (body) => {
      runtime.current = { ...runtime.current, ...body }
    })

    const toggle = deviceFlowSwitch(page)
    // First visit to the admin chunk on a cold dev server: allow for the transform.
    await expect(toggle).toBeVisible({ timeout: 30_000 })
    await expect(toggle).toHaveAttribute("aria-checked", "false")

    await toggle.click()
    const confirm = page.getByRole("alertdialog", { name: /开启 OAuth2 设备授权|Turn on OAuth2 device authorization/ })
    await confirm.getByRole("button", { name: /^(开启|Turn on)$/ }).click()

    await expect(page.locator("[data-sonner-toast][data-type=\"success\"]").filter({ hasText: /OAuth2 设备授权已开启|OAuth2 device authorization turned on/ })).toBeVisible()
    await expect(deviceFlowSwitch(page)).toHaveAttribute("aria-checked", "true")
    expect(calls.filter((call) => call.method === "PUT")).toEqual([
      { method: "PUT", path: `${CONFIG_PATH}/runtime`, body: { oauth2DeviceFlowEnabled: true } },
    ])
  })

  test("turns the webhooks of OAuth apps off after asking", async ({ page }) => {
    const runtime = { current: { webhookEnabled: true, oauth2DeviceFlowEnabled: true } as Record<string, unknown> }
    const calls = await openSystemConfig(page, runtime, (body) => {
      runtime.current = { ...runtime.current, ...body }
    })

    const toggle = page.getByRole("switch", { name: /OAuth 应用的 Webhook 推送|Webhooks of OAuth apps/ })
    await expect(toggle).toHaveAttribute("aria-checked", "true", { timeout: 30_000 })
    await toggle.click()
    const confirm = page.getByRole("alertdialog", { name: /关闭 Webhook 推送|Turn off webhook delivery/ })
    await expect(confirm).toContainText(/所有 OAuth 应用|No OAuth app/)
    await confirm.getByRole("button", { name: /^(关闭|Turn off)$/ }).click()

    await expect(page.locator("[data-sonner-toast][data-type=\"success\"]").filter({ hasText: /Webhook 推送已关闭|Webhook delivery turned off/ })).toBeVisible()
    await expect(toggle).toHaveAttribute("aria-checked", "false")
    await expect(deviceFlowSwitch(page)).toHaveAttribute("aria-checked", "true")
    expect(calls.filter((call) => call.method === "PUT")).toEqual([
      { method: "PUT", path: `${CONFIG_PATH}/runtime`, body: { webhookEnabled: false } },
    ])
  })

  test("cancelling the confirmation changes nothing", async ({ page }) => {
    const runtime = { current: { oauth2DeviceFlowEnabled: true } as Record<string, unknown> }
    const calls = await openSystemConfig(page, runtime, () => undefined)

    const toggle = deviceFlowSwitch(page)
    await expect(toggle).toBeVisible({ timeout: 30_000 })
    await expect(toggle).toHaveAttribute("aria-checked", "true")

    await toggle.click()
    const confirm = page.getByRole("alertdialog", { name: /关闭 OAuth2 设备授权|Turn off OAuth2 device authorization/ })
    await confirm.getByRole("button", { name: /^(取消|Cancel)$/ }).click()

    await expect(confirm).toBeHidden()
    await expect(toggle).toHaveAttribute("aria-checked", "true")
    expect(calls.filter((call) => call.method === "PUT")).toEqual([])
  })

  test("warns when the backend ignores the switch", async ({ page }) => {
    // A backend that predates the switch accepts the PUT and keeps omitting the member.
    const runtime = { current: { webhookEnabled: true } as Record<string, unknown> }
    await openSystemConfig(page, runtime, () => undefined)

    const toggle = deviceFlowSwitch(page)
    await expect(toggle).toBeVisible({ timeout: 30_000 })
    await toggle.click()
    await page.getByRole("alertdialog").getByRole("button", { name: /^(开启|Turn on)$/ }).click()

    await expect(page.locator("[data-sonner-toast][data-type=\"warning\"]").filter({ hasText: /后端没有应用该开关|did not apply the switch/ })).toBeVisible()
    await expect(deviceFlowSwitch(page)).toHaveAttribute("aria-checked", "false")
  })
})

test.describe("admin re-authentication", () => {
  test.describe.configure({ timeout: 60_000 })

  function reauthDialog(page: Page) {
    return page.getByRole("dialog", { name: /验证管理员密码|Confirm your password/ })
  }

  test("asks for the password and retries the runtime switch", async ({ page }) => {
    const runtime = { current: { oauth2DeviceFlowEnabled: false } as Record<string, unknown> }
    const calls = await openSystemConfig(page, runtime, (body) => {
      runtime.current = { ...runtime.current, ...body }
    }, { required: true })

    const toggle = deviceFlowSwitch(page)
    await expect(toggle).toBeVisible({ timeout: 30_000 })
    await toggle.click()
    await page.getByRole("alertdialog").getByRole("button", { name: /^(开启|Turn on)$/ }).click()

    const dialog = reauthDialog(page)
    await expect(dialog).toBeVisible()
    const password = dialog.getByLabel(/当前密码|Current password/)
    await expect(password).toHaveAttribute("type", "password")
    await expect(password).toHaveAttribute("autocomplete", "current-password")
    const submit = dialog.getByRole("button", { name: /验证并继续|Confirm and continue/ })

    await password.fill("wrong password")
    await submit.click()
    await expect(dialog.getByRole("alert")).toHaveText(/密码不正确|Incorrect password/)
    await expect(dialog).toBeVisible()
    await expect(password).toHaveValue("")

    await password.fill(ADMIN_PASSWORD)
    await submit.click()
    await expect(dialog).toBeHidden()

    await expect(page.locator("[data-sonner-toast][data-type=\"success\"]").filter({ hasText: /OAuth2 设备授权已开启|OAuth2 device authorization turned on/ })).toBeVisible()
    await expect(deviceFlowSwitch(page)).toHaveAttribute("aria-checked", "true")
    expect(calls.filter((call) => call.method !== "GET")).toEqual([
      { method: "PUT", path: `${CONFIG_PATH}/runtime`, body: { oauth2DeviceFlowEnabled: true } },
      { method: "POST", path: REAUTH_PATH, body: { passwordMatches: false } },
      { method: "POST", path: REAUTH_PATH, body: { passwordMatches: true } },
      { method: "PUT", path: `${CONFIG_PATH}/runtime`, body: { oauth2DeviceFlowEnabled: true } },
    ])
  })

  test("waits out the limit of wrong passwords in the dialog, also when it is opened again", async ({ page }) => {
    await page.clock.install()
    const reauth: ReauthState = { required: true, limited: 50 }
    const runtime = { current: { oauth2DeviceFlowEnabled: false } as Record<string, unknown> }
    const calls = await openSystemConfig(page, runtime, (body) => {
      runtime.current = { ...runtime.current, ...body }
    }, reauth)
    await expect(deviceFlowSwitch(page)).toBeVisible({ timeout: 30_000 })
    await deviceFlowSwitch(page).click()
    const turnOn = page.getByRole("alertdialog").getByRole("button", { name: /^(开启|Turn on)$/ })
    await turnOn.click()

    const dialog = reauthDialog(page)
    const password = dialog.getByLabel(/当前密码|Current password/)
    const submit = dialog.getByRole("button", { name: /验证并继续|Confirm and continue/ })
    await password.fill(ADMIN_PASSWORD)
    await submit.click()
    await expect(dialog.getByRole("alert")).toHaveText(/请在 \d+ 秒后再试|Try again in \d+/)
    await expect(password).toHaveValue("")
    await expect(submit).toBeDisabled()
    await expect(page.locator("[data-sonner-toast]")).toHaveCount(0)

    await dialog.getByRole("button", { name: /^(取消|Cancel)$/ }).click()
    // The closing dialog looks the same: what is typed there is lost.
    await expect(dialog).toHaveCount(0)
    await turnOn.click()
    await expect(submit).toBeDisabled()
    await password.fill(ADMIN_PASSWORD)
    await password.press("Enter")
    // Nothing is sent while the wait is running.
    expect(calls.filter((call) => call.path === REAUTH_PATH)).toHaveLength(1)

    reauth.limited = undefined
    await page.clock.fastForward("01:00")
    await expect(submit).toBeEnabled()
    await expect(dialog.getByRole("alert")).toHaveCount(0)
    await submit.click()
    await expect(deviceFlowSwitch(page)).toHaveAttribute("aria-checked", "true")
    expect(calls.filter((call) => call.path === REAUTH_PATH)).toHaveLength(2)
  })

  test("keeps the wait of an answer that came after the dialog was cancelled", async ({ page }) => {
    await openSystemConfig(page, { current: { oauth2DeviceFlowEnabled: false } }, () => undefined, { required: true, limited: 60 })
    let answer = () => {}
    const held = new Promise<void>((resolve) => {
      answer = resolve
    })
    await page.route(`**${REAUTH_PATH}`, async (route) => {
      await held
      await route.fallback()
    })
    await expect(deviceFlowSwitch(page)).toBeVisible({ timeout: 30_000 })
    await deviceFlowSwitch(page).click()
    const turnOn = page.getByRole("alertdialog").getByRole("button", { name: /^(开启|Turn on)$/ })
    await turnOn.click()
    const dialog = reauthDialog(page)
    await dialog.getByLabel(/当前密码|Current password/).fill(ADMIN_PASSWORD)
    await dialog.getByRole("button", { name: /验证并继续|Confirm and continue/ }).click()
    await dialog.getByRole("button", { name: /^(取消|Cancel)$/ }).click()
    const answered = page.waitForResponse((response) => response.url().endsWith(REAUTH_PATH) && response.request().method() === "POST")
    await expect(dialog).toHaveCount(0)
    answer()
    await answered

    await turnOn.click()
    await expect(dialog.getByRole("alert")).toHaveText(/后再试|Try again in/)
    await expect(dialog.getByRole("button", { name: /验证并继续|Confirm and continue/ })).toBeDisabled()
  })

  test("names the longest wait when the backend's own cannot be read", async ({ page }) => {
    await openSystemConfig(page, { current: { oauth2DeviceFlowEnabled: false } }, () => undefined, { required: true, limited: null })
    await expect(deviceFlowSwitch(page)).toBeVisible({ timeout: 30_000 })
    await deviceFlowSwitch(page).click()
    await page.getByRole("alertdialog").getByRole("button", { name: /^(开启|Turn on)$/ }).click()
    const dialog = reauthDialog(page)
    await dialog.getByLabel(/当前密码|Current password/).fill(ADMIN_PASSWORD)
    const submit = dialog.getByRole("button", { name: /验证并继续|Confirm and continue/ })
    await submit.click()
    await expect(dialog.getByRole("alert")).toHaveText(/15 分钟|15 minutes/)
    await expect(submit).toBeEnabled()
  })

  test("cancelling the password prompt leaves the switch unchanged", async ({ page }) => {
    // Giving up on the password prompt is the admin's own choice, not a
    // failure: nothing ran, so there is no toast and no inline error. The
    // switch confirmation stays open and idle, ready to retry or cancel.
    const runtime = { current: { oauth2DeviceFlowEnabled: false } as Record<string, unknown> }
    const calls = await openSystemConfig(page, runtime, (body) => {
      runtime.current = { ...runtime.current, ...body }
    }, { required: true })

    const toggle = deviceFlowSwitch(page)
    await expect(toggle).toBeVisible({ timeout: 30_000 })
    await toggle.click()
    const confirm = page.getByRole("alertdialog", { name: /开启 OAuth2 设备授权|Turn on OAuth2 device authorization/ })
    const confirmButton = confirm.getByRole("button", { name: /^(开启|Turn on)$/ })
    await confirmButton.click()

    // While the modal password prompt is on top, the confirmation underneath
    // is hidden from the accessibility tree, so it is only checked afterwards.
    const dialog = reauthDialog(page)
    await expect(dialog).toBeVisible()
    await dialog.getByLabel(/当前密码|Current password/).fill("typed then abandoned")
    await dialog.getByRole("button", { name: /^(取消|Cancel)$/ }).click()
    await expect(dialog).toBeHidden()

    // The pending state ends without a report: the confirm button is usable
    // again, no alert line appears and no toast of any kind fires.
    await expect(confirm).toBeVisible()
    await expect(confirmButton).toBeEnabled()
    await expect(confirmButton).not.toHaveAttribute("aria-busy", /.*/)
    await expect(confirm.getByRole("alert")).toHaveCount(0)
    await expect(page.locator("[data-sonner-toast]")).toHaveCount(0)
    expect(calls.filter((call) => call.method !== "GET")).toEqual([
      { method: "PUT", path: `${CONFIG_PATH}/runtime`, body: { oauth2DeviceFlowEnabled: true } },
    ])

    // Backing out of the confirmation closes it and still changes nothing.
    await confirm.getByRole("button", { name: /^(取消|Cancel)$/ }).click()
    await expect(confirm).toBeHidden()
    await expect(deviceFlowSwitch(page)).toHaveAttribute("aria-checked", "false")
    await expect(page.locator("[data-sonner-toast]")).toHaveCount(0)
    expect(calls.filter((call) => call.method !== "GET")).toHaveLength(1)
  })
})

// The settings-style page around the switch: a status strip and a read-only
// credentials list fed by GET /api/admin/config/runtime, and the public API
// allowlist (GET/PUT /api/admin/config/public-api-keys, body
// { publicApiAllowedKeys: string[] }) edited as a list.
test.describe("admin system config lists", () => {
  test.describe.configure({ timeout: 60_000 })

  test("reports what the runtime configuration carries and nothing it does not", async ({ page }) => {
    // What the backend's GET /api/admin/config/runtime answers (runtimeConfigResponse).
    const runtime = { current: {
      publicApiAllowedKeys: ["userCards", "userDecks", "userAreas"],
      privateApiTokenConfigured: true,
      privateApiUserAgent: "HarukiBot/3",
      webhookJwtSecretConfigured: false,
      webhookEnabled: false,
      oauth2DeviceFlowEnabled: true,
    } as Record<string, unknown> }
    await openSystemConfig(page, runtime, () => undefined, { required: false }, { current: ["userCards", "userDecks", "userAreas"] })

    const status = page.getByTestId("config-status")
    const fact = (label: RegExp) => status.locator("dl > div").filter({ hasText: label }).locator("dd")
    await expect(fact(/设备授权|Device authorization/)).toHaveText(/已开启|On/, { timeout: 30_000 })
    await expect(fact(/Webhook/)).toHaveText(/已关闭|Off/)
    await expect(fact(/允许的数据键|Allowed data keys/)).toHaveText("3")
    await expect(fact(/密钥|Secrets/)).toHaveText(/^1 \/ 1 /)
    await expect(status.locator("dl > div")).toHaveCount(4)

    const credentials = page.getByTestId("config-credentials")
    await expect(credentials.locator("[data-secret]")).toHaveCount(1)
    await expect(credentials.locator("[data-secret=privateApiTokenConfigured]")).toContainText(/已配置|Set/)
    await expect(credentials).toContainText("HarukiBot/3")
    // HarukiProxy v3 signs in with OAuth2: the backend has no shared key,
    // unpack key, user agent or version to report, and the page lists none.
    await expect(page.getByText(/HarukiProxy/)).toHaveCount(0)
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
  })

  test("a secret the backend does not report is unknown, not unset", async ({ page }) => {
    const runtime = { current: { webhookEnabled: true } as Record<string, unknown> }
    await openSystemConfig(page, runtime, () => undefined)

    const credentials = page.getByTestId("config-credentials")
    await expect(credentials.locator("[data-secret=privateApiTokenConfigured]")).toContainText("—", { timeout: 30_000 })
    const secrets = page.getByTestId("config-status").locator("dl > div").filter({ hasText: /密钥|Secrets/ }).locator("dd")
    await expect(secrets).toHaveText("—")
  })

  test("the runtime editor leaves the allowlist out, so saving another field does not send it", async ({ page }) => {
    const runtime = { current: {
      publicApiAllowedKeys: ["userCards", "userDecks"],
      privateApiTokenConfigured: true,
      privateApiUserAgent: "HarukiBot/3",
      webhookJwtSecretConfigured: true,
      webhookEnabled: true,
      oauth2DeviceFlowEnabled: false,
    } as Record<string, unknown> }
    const calls = await openSystemConfig(page, runtime, (body) => {
      runtime.current = { ...runtime.current, ...body }
    }, { required: false }, { current: ["userCards", "userDecks"] })

    const group = page.getByTestId("config-runtime")
    const editor = group.getByRole("textbox", { name: /运行时配置|Runtime configuration/ })
    await expect(editor).toBeVisible({ timeout: 30_000 })
    const shown = JSON.parse(await editor.inputValue()) as Record<string, unknown>
    expect(Object.keys(shown).sort()).toEqual([
      "oauth2DeviceFlowEnabled",
      "privateApiTokenConfigured",
      "privateApiUserAgent",
      "webhookEnabled",
      "webhookJwtSecretConfigured",
    ])
    // Loaded, nothing edited: not reported as changed.
    await expect(group.getByRole("status")).toHaveCount(0)
    // The list still shows the allowlist, in its own group.
    await expect(page.getByTestId("config-allowed-keys").locator("[data-key]")).toHaveCount(2)

    await editor.fill(JSON.stringify({ ...shown, webhookEnabled: false }, null, 2))
    await group.getByRole("button", { name: /^(保存|Save)$/ }).click()
    await page.getByRole("alertdialog").getByRole("button", { name: /^(应用|Apply)$/ }).click()
    await expect(page.locator("[data-sonner-toast][data-type=\"success\"]").filter({ hasText: /运行时配置更新成功|Runtime configuration updated/ })).toBeVisible()

    const puts = calls.filter((call) => call.method === "PUT")
    expect(puts).toHaveLength(1)
    expect(puts[0]?.path).toBe(`${CONFIG_PATH}/runtime`)
    // The backend empties its game-data cache when a runtime PUT carries the allowlist.
    expect(puts[0]?.body).not.toHaveProperty("publicApiAllowedKeys")
    expect(puts[0]?.body).toMatchObject({ webhookEnabled: false })
  })

  test("the runtime editor formats the document and puts the cursor on a syntax error", async ({ page }) => {
    const foreignScripts: string[] = []
    page.on("request", (request) => {
      const { host } = new URL(request.url())
      // index.html loads the analytics tag on every page.
      if (request.resourceType() === "script" && host !== APP_HOST && host !== "www.googletagmanager.com") foreignScripts.push(request.url())
    })
    const runtime = { current: { webhookEnabled: true } as Record<string, unknown> }
    const calls = await openSystemConfig(page, runtime, (body) => {
      runtime.current = { ...runtime.current, ...body }
    })
    const group = page.getByTestId("config-runtime")
    const editor = group.getByRole("textbox", { name: /运行时配置|Runtime configuration/ })
    const save = group.getByRole("button", { name: /^(保存|Save)$/ })
    const format = group.getByRole("button", { name: /^(格式化|Format)$/ })
    await expect(editor).toHaveValue('{\n  "webhookEnabled": true\n}', { timeout: 30_000 })

    // The comma after the first member is missing.
    await editor.fill('{\n  "webhookEnabled": false\n  "privateApiUserAgent": "Bot/4"\n}')
    await save.click()
    await expect(group.getByRole("alert")).toHaveText(/第 3 行第 3 列|line 3, column 3/)
    await expect(editor).toBeFocused()
    expect(await editor.evaluate((field: HTMLTextAreaElement) => field.value.slice(field.selectionStart))).toMatch(/^"privateApiUserAgent"/)
    await expect(page.getByRole("alertdialog")).toHaveCount(0)

    // The same mistake far down a long document: every attempt scrolls to it.
    const head = Array.from({ length: 80 }, (_, index) => `  "key${index}": ${index},\n`).join("")
    await editor.fill(`{\n${head}  oops\n${head}}`)
    for (const attempt of [save, format]) {
      await editor.evaluate((field: HTMLTextAreaElement) => { field.scrollTop = 0 })
      await attempt.click()
      await expect(group.getByRole("alert")).toHaveText(/第 82 行第 3 列|line 82, column 3/)
      await expect(editor).toBeFocused()
      const lineOffset = await editor.evaluate((field: HTMLTextAreaElement) => {
        const lineHeight = field.scrollHeight / field.value.split("\n").length
        return 82 * lineHeight - field.scrollTop - field.clientHeight / 2
      })
      expect(Math.abs(lineOffset)).toBeLessThan(40)
    }
    // And far to the right, in a document without line breaks.
    await editor.fill(`{${head.replaceAll(/\s/g, "")}oops}`)
    await save.click()
    await expect(group.getByRole("alert")).toHaveText(/第 1 行|line 1, /)
    expect(await editor.evaluate((field: HTMLTextAreaElement) => field.scrollWidth - field.clientWidth - field.scrollLeft)).toBeLessThan(40)

    // An edit drops the message; formatting keeps the content.
    await editor.fill('{"webhookEnabled":false,"privateApiUserAgent":"Bot/4"}')
    await expect(group.getByRole("alert")).toHaveCount(0)
    await format.click()
    await expect(editor).toHaveValue('{\n  "webhookEnabled": false,\n  "privateApiUserAgent": "Bot/4"\n}')

    // Valid JSON, but not an object.
    await editor.fill("[1]")
    await save.click()
    await expect(group.getByRole("alert")).toHaveText(/必须是一个 JSON 对象|must be a JSON object/)
    expect(calls.filter((call) => call.method === "PUT")).toEqual([])
    expect(foreignScripts).toEqual([])
  })

  test("edits the allowlist as a list and sends it only on save", async ({ page }) => {
    const runtime = { current: { oauth2DeviceFlowEnabled: false } as Record<string, unknown> }
    const apiKeys = { current: ["userCards", "userDecks"] }
    const calls = await openSystemConfig(page, runtime, () => undefined, { required: false }, apiKeys)

    const group = page.getByTestId("config-allowed-keys")
    const row = (key: string) => group.locator(`[data-key="${key}"]`)
    await expect(group.locator("[data-key]")).toHaveCount(2, { timeout: 30_000 })
    const save = group.getByRole("button", { name: /^(保存|Save)$/ })
    await expect(save).toBeDisabled()

    // Removing strikes the key out in place; it can be brought back until saved.
    await group.getByRole("button", { name: /移除 userDecks|Remove userDecks/ }).click()
    await expect(row("userDecks")).toHaveAttribute("data-state", "removed")
    await group.getByRole("button", { name: /恢复 userDecks|Restore userDecks/ }).click()
    await expect(row("userDecks")).toHaveAttribute("data-state", "kept")
    await group.getByRole("button", { name: /移除 userDecks|Remove userDecks/ }).click()

    // Several keys at once; one already on the list is reported and left in the field.
    const input = group.getByRole("textbox", { name: /添加数据键|Add data keys/ })
    await input.fill("userAreas, userCards userHonors")
    await group.getByRole("button", { name: /^(添加|Add)$/ }).click()
    await expect(group.getByRole("alert")).toContainText("userCards")
    await expect(input).toHaveValue("userCards")
    await expect(row("userAreas")).toHaveAttribute("data-state", "added")
    await expect(row("userHonors")).toHaveAttribute("data-state", "added")
    await expect(group.getByRole("status")).toHaveText(/有未保存的更改|Unsaved changes/)
    expect(calls.filter((call) => call.method === "PUT")).toEqual([])

    await save.click()
    await expect(page.locator("[data-sonner-toast][data-type=\"success\"]").filter({ hasText: /允许的数据键已保存|Allowed data keys saved/ })).toBeVisible()
    expect(calls.filter((call) => call.method === "PUT")).toEqual([
      { method: "PUT", path: `${CONFIG_PATH}/public-api-keys`, body: { publicApiAllowedKeys: ["userCards", "userAreas", "userHonors"] } },
    ])
    await expect(group.locator("[data-key]")).toHaveCount(3)
    await expect(group.locator("[data-state=kept]")).toHaveCount(3)
    await expect(save).toBeDisabled()
  })

  test("reset drops the pending edits without a request", async ({ page }) => {
    const runtime = { current: {} as Record<string, unknown> }
    const calls = await openSystemConfig(page, runtime, () => undefined, { required: false }, { current: ["userCards"] })
    const group = page.getByTestId("config-allowed-keys")
    await expect(group.locator("[data-key]")).toHaveCount(1, { timeout: 30_000 })
    await group.getByRole("button", { name: /移除 userCards|Remove userCards/ }).click()
    await group.getByRole("textbox", { name: /添加数据键|Add data keys/ }).fill("userDecks")
    await group.getByRole("button", { name: /^(添加|Add)$/ }).click()
    await expect(group.locator("[data-key]")).toHaveCount(2)
    await group.getByRole("button", { name: /^(还原|Reset)$/ }).click()
    await expect(group.locator("[data-key]")).toHaveCount(1)
    await expect(group.locator("[data-key=userCards]")).toHaveAttribute("data-state", "kept")
    expect(calls.filter((call) => call.method === "PUT")).toEqual([])
  })

  test("mobile settings list fits without sideways scrolling", async ({ page }, testInfo) => {
    await page.setViewportSize({ width: 390, height: 844 })
    const runtime = { current: { oauth2DeviceFlowEnabled: true, privateApiUserAgent: "HarukiBot/3.2.1 (linux; amd64) with-a-long-suffix-for-wrapping" } as Record<string, unknown> }
    await openSystemConfig(page, runtime, () => undefined, { required: false }, { current: ["userChallengeLiveSoloHighScoreRewardsAndMoreKeysThanFit", "userCards"] })
    await expect(page.getByTestId("config-allowed-keys").locator("[data-key]")).toHaveCount(2, { timeout: 30_000 })
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
    await page.screenshot({ path: testInfo.outputPath("admin-system-config-mobile.png"), fullPage: true, animations: "disabled" })
  })
})
