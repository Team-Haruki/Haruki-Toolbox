import { expect, test } from "./test"
import { visitSignedOut } from "./session"

// Who receives data must be readable for everybody, signed in or not.

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("settings", JSON.stringify({ locale: "zh-CN", theme: "light" }))
  })
  await visitSignedOut(page)
})

test("the privacy policy names bot sync, analytics and what storage can be refused", async ({ page }) => {
  await page.goto("/privacy")
  await expect(page.getByText(/^第三方 QQ 群 Bot 同步：.*出生日期、设备信息、登录令牌/)).toBeVisible({ timeout: 30_000 })
  await expect(page.getByText(/^访问统计：公开页面使用 Google Analytics，.*不加载 Google 的脚本/)).toBeVisible()
  await expect(page.getByText(/^非必需的本地数据：/)).toBeVisible()
  await expect(page.getByText(/^数据授权：/)).toBeVisible()
  await expect(page.getByText(/^iOS 模块的代理模式：/)).toBeVisible()
  await expect(page.getByText(/legal\.privacy\./)).toHaveCount(0)
})

test("the terms say what turning on bot sync agrees to", async ({ page }) => {
  await page.goto("/tos")
  await expect(page.getByText(/^开启第三方 QQ 群 Bot 同步，即表示您同意/)).toBeVisible({ timeout: 30_000 })
  await expect(page.getByText(/legal\.tos\./)).toHaveCount(0)
})
