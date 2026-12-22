import { expect, test } from "@playwright/test"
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
