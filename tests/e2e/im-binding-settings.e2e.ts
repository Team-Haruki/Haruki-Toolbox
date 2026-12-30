import { expect, test, type Page } from "./test"
import { signIn } from "./session"

test("unbinding the own QQ warns about the authorizations it deletes and drops them from the page", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("settings", JSON.stringify({ locale: "zh-CN", theme: "light" })))
  await page.route("**/*", (route) => {
    const url = new URL(route.request().url())
    if (url.host === "127.0.0.1:4173") return route.continue()
    if (route.request().method() === "DELETE" && url.pathname === "/api/user/toolbox-test/social-platform/clear") {
      return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ status: 200, message: "ok" }) })
    }
    return route.abort()
  })
  await signIn(page, {
    name: "Ena",
    userId: "toolbox-test",
    emailInfo: { email: "ena@example.com", verified: true },
    socialPlatformInfo: { platform: "qq", userId: "10001", verified: true },
    authorizeSocialPlatformInfo: [{ platformId: 1, platform: "qq", userId: "20002", comment: "朋友" }],
  })
  await page.goto("/user/harukibot-authorization")
  await expect(page.getByText("20002")).toBeVisible({ timeout: 30_000 })

  await page.getByTestId("im-binding").getByRole("button", { name: "取消绑定" }).click()
  const dialog = page.getByRole("alertdialog")
  await expect(dialog).toContainText("授权也会全部删除")
  await dialog.getByRole("button", { name: "确认" }).click()
  await expect(dialog).toBeHidden()
  await expect(page.getByText("20002")).toHaveCount(0)
})

const SOCIAL_API = "/api/user/toolbox-test/social-platform/"

/** Answers the binding endpoints with `[status, message, data]` and keeps what was sent. */
async function openBinding(page: Page, account: Record<string, unknown>, answers: Record<string, [number, string, unknown?]> = {}) {
  const sent: Array<[string, unknown]> = []
  await page.addInitScript(() => localStorage.setItem("settings", JSON.stringify({ locale: "zh-CN", theme: "light" })))
  await page.route("**/*", (route) => {
    const url = new URL(route.request().url())
    if (url.host === "127.0.0.1:4173") return route.continue()
    const name = url.pathname.startsWith(SOCIAL_API) ? url.pathname.slice(SOCIAL_API.length) : ""
    const answer = answers[name]
    if (!answer) return route.abort()
    sent.push([name, route.request().postDataJSON()])
    const [status, message, updatedData] = answer
    return route.fulfill({ status, contentType: "application/json", body: JSON.stringify({ status, message, updatedData }) })
  })
  await signIn(page, { name: "Ena", userId: "toolbox-test", ...account })
  await page.goto("/user/harukibot-authorization")
  await expect(page.getByTestId("im-binding")).toBeVisible({ timeout: 30_000 })
  return sent
}

const QQ_ADDRESS = { emailInfo: { email: "123456@qq.com", verified: true } }
const BOUND = { socialPlatformInfo: { platform: "qq", userId: "123456", verified: true } }
const bindWithAddress = (page: Page) => page.getByRole("button", { name: "用账号邮箱绑定 QQ 123456" })

test("binds the QQ number of the account's address without a code", async ({ page }) => {
  const sent = await openBinding(page, QQ_ADDRESS, { "verify-qq-mail": [200, "social platform verified", BOUND] })
  await bindWithAddress(page).click()
  await expect(page.getByTestId("im-binding")).toContainText("已验证")
  await expect(page.getByTestId("im-binding")).toContainText("123456")
  await expect(bindWithAddress(page)).toHaveCount(0)
  expect(sent).toEqual([["verify-qq-mail", { useAccountEmail: true }]])
})

test("goes on to the code when the address no longer proves the number", async ({ page }) => {
  const sent = await openBinding(page, QQ_ADDRESS, {
    "verify-qq-mail": [400, "the account email does not confirm a QQ number, verify with a code"],
    "send-qq-mail": [200, "verification code sent"],
  })
  await bindWithAddress(page).click()
  await expect(page.getByRole("dialog").getByPlaceholder("请输入邮件验证码")).toBeVisible()
  await expect(page.locator("[data-sonner-toast][data-type=error]")).toHaveCount(0)
  await expect(page.getByRole("alert")).toHaveCount(0)
  expect(sent).toEqual([["verify-qq-mail", { useAccountEmail: true }], ["send-qq-mail", { qq: "123456" }]])
})

test("binds a typed QQ number with the code from its mailbox", async ({ page }) => {
  const sent = await openBinding(page, { emailInfo: { email: "ena@example.com", verified: true } }, {
    "send-qq-mail": [200, "verification code sent"],
    "verify-qq-mail": [200, "social platform verified", BOUND],
  })
  const card = page.getByTestId("im-binding")
  await card.getByLabel("QQ 号").fill("12a")
  await card.getByRole("button", { name: "发送邮件验证码" }).click()
  await expect(card.getByRole("alert")).toContainText("QQ 号必须为纯数字")
  await card.getByLabel("QQ 号").fill("123456")
  await card.getByRole("button", { name: "发送邮件验证码" }).click()
  const dialog = page.getByRole("dialog")
  await dialog.getByPlaceholder("请输入邮件验证码").fill("246810")
  await dialog.getByRole("button", { name: "验证", exact: true }).click()
  await expect(dialog).toBeHidden()
  await expect(card).toContainText("已验证")
  expect(sent).toEqual([["send-qq-mail", { qq: "123456" }], ["verify-qq-mail", { qq: "123456", oneTimePassword: "246810" }]])
})

test("says when the mailbox of the number takes no mail", async ({ page }) => {
  await openBinding(page, { emailInfo: { email: "ena@example.com", verified: true } }, {
    "send-qq-mail": [422, "this mailbox does not accept our emails"],
  })
  const card = page.getByTestId("im-binding")
  await card.getByLabel("QQ 号").fill("123456")
  await card.getByRole("button", { name: "发送邮件验证码" }).click()
  await expect(card.getByRole("alert")).toHaveText("邮件发不到这个邮箱，请检查地址或换一个")
  await expect(page.getByRole("dialog")).toHaveCount(0)
})

test("a number that is bound but not verified can be verified or removed, another platform only removed", async ({ page }) => {
  await openBinding(page, { ...QQ_ADDRESS, socialPlatformInfo: { platform: "qq", userId: "123456", verified: false } })
  const card = page.getByTestId("im-binding")
  await expect(card.getByRole("button", { name: "发送邮件验证码" })).toBeVisible()
  await expect(card.getByRole("button", { name: "取消绑定" })).toBeVisible()

  await openBinding(page, { ...QQ_ADDRESS, socialPlatformInfo: { platform: "discord", userId: "ena", verified: false } })
  await expect(card).toContainText("Discord")
  await expect(card.getByRole("button", { name: "取消绑定" })).toBeVisible()
  await expect(card.getByRole("button", { name: "发送邮件验证码" })).toHaveCount(0)
})

test("says when another account has the number", async ({ page }) => {
  const sent = await openBinding(page, QQ_ADDRESS, { "verify-qq-mail": [409, "QQ binding already exists"] })
  await bindWithAddress(page).click()
  await expect(page.getByTestId("im-binding").getByRole("alert")).toContainText("QQ")
  await expect(bindWithAddress(page)).toBeEnabled()
  expect(sent).toHaveLength(1)
})

for (const [name, account] of [
  ["an address that is not verified", { emailInfo: { email: "123456@qq.com", verified: false } }],
  ["another name of a QQ mailbox", { emailInfo: { email: "ena@qq.com", verified: true } }],
  ["an account that has a QQ number", { ...QQ_ADDRESS, ...BOUND }],
] as const) {
  test(`offers no binding by address for ${name}`, async ({ page }) => {
    await openBinding(page, account)
    await expect(page.getByTestId("im-binding-account-email")).toHaveCount(0)
  })
}
