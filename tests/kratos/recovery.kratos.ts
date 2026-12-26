import { expect, test } from "@playwright/test"
import { createIdentity, createRecovery, deleteIdentity, mockBackend, probeSession, type TestIdentity } from "./helpers"

// The link and the code of a recovery mail, as the backend makes them through
// the Kratos admin API, opened in a browser that has seen neither before.
let identity: TestIdentity

test.beforeEach(async ({ request }) => {
  identity = await createIdentity(request)
})

test.afterEach(async ({ request }) => {
  await deleteIdentity(request, identity)
})

test("a mailed code signs in and goes on to the password; the link works once", async ({ page, request, browser }) => {
  await mockBackend(page)
  const { link, code } = await createRecovery(request, identity)
  await page.goto(link)
  const field = page.getByLabel("验证码", { exact: true })
  const submit = page.getByRole("button", { name: "验证", exact: true })

  await field.fill(code === "000000" ? "111111" : "000000")
  await submit.click()
  await expect(page.getByRole("alert")).toContainText("验证码无效或已使用")

  await field.fill(code)
  await submit.click()
  await expect(page).toHaveURL(/\/user\/settings/)
  expect((await probeSession(page)).status).toBe(200)

  // The flow of the recovery takes the new password and nothing else, also once it is saved.
  await expect(page.getByTestId("kratos-settings-messages")).toContainText("账号已成功找回")
  const groups = page.locator("[data-kratos-group]")
  await expect(groups).toHaveCount(1)
  await page.getByLabel("新密码", { exact: true }).fill(`New-${identity.password}`)
  await page.getByRole("button", { name: "保存密码", exact: true }).click()
  await expect(page.getByTestId("kratos-settings-messages")).toContainText("设置已保存")
  await expect(groups).toHaveCount(1)
  await expect(groups).toHaveAttribute("data-kratos-group", "password")

  const other = await (await browser.newContext()).newPage()
  await mockBackend(other)
  await other.goto(link)
  await expect(other.getByRole("alert")).toHaveText("这个链接已经用过了，请重新发送邮件")
  await expect(other.getByLabel("邮箱", { exact: true })).toBeVisible()
  await other.context().close()
})

test("an expired link asks for the address again", async ({ page, request }) => {
  await mockBackend(page)
  const { link } = await createRecovery(request, identity, "1s")
  await page.waitForTimeout(1500)
  await page.goto(link)
  await expect(page.getByRole("alert")).toHaveText("链接已失效，请重新发送邮件")
  await expect(page.getByLabel("邮箱", { exact: true })).toBeVisible()
})
