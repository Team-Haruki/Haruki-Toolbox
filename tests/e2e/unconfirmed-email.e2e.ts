import { signIn } from "./session"
import { expect, test, type Page } from "./test"

// An account without a confirmed address: the admin lists of the backend carry
// a stand-in for it, the account itself is told an empty one.
const USER_ID = "8532000001"
const STAND_IN = `${USER_ID}@unconfirmed.invalid`
const TEXT = "没有已确认的邮箱"
const NOBODY = { userId: USER_ID, name: "换过邮箱的用户", role: "user", banned: false }

const ANSWERS: Record<string, unknown> = {
  "/api/admin/users": { items: [{ ...NOBODY, email: STAND_IN, createdAt: "2026-01-01T00:00:00Z" }], total: 1, page: 1, pageSize: 20, totalPages: 1, hasMore: false },
  [`/api/admin/users/${USER_ID}/detail`]: {
    userData: { ...NOBODY, emailInfo: { email: "", verified: false }, gameAccountBindings: [], authorizeSocialPlatformInfo: [] },
    banned: false, createdAt: "2026-01-01T00:00:00Z",
  },
  "/api/admin/sponsors/toolbox-users": {
    items: [{ ...NOBODY, email: STAND_IN, eligible: true, accessOverride: "", verificationMethod: "order", afdianUserId: null }],
    total: 1, page: 1, pageSize: 20,
  },
  "/api/admin/users/ticket-notification-recipients": {
    items: [{ ...NOBODY, email: STAND_IN, role: "admin", ticketEmailNotificationsEnabled: true }], total: 1,
  },
  "/api/admin/game-account-bindings": {
    items: [{ id: 1, server: "jp", gameUserId: "7480000000000001", verified: true, owner: { ...NOBODY, email: STAND_IN } }],
    total: 1, page: 1, pageSize: 20, totalPages: 1, hasMore: false,
  },
}

async function open(page: Page, path: string, account: Record<string, unknown> = {}) {
  await page.addInitScript(() => localStorage.setItem("settings", JSON.stringify({ locale: "zh-CN", theme: "light" })))
  await page.route("**/*", (route) => {
    const url = new URL(route.request().url())
    if (url.host === "127.0.0.1:4173") return route.continue()
    const updatedData = ANSWERS[url.pathname]
    return updatedData
      ? route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ status: 200, message: "ok", updatedData }) })
      : route.abort()
  })
  await signIn(page, { userId: "admin-1", name: "Admin", role: "super_admin", ...account })
  await page.goto(path)
}

for (const path of ["/admin/users", "/admin/sponsors", "/admin/game-bindings"]) {
  test(`${path} says that an account has no confirmed address`, async ({ page }) => {
    await open(page, path)
    await expect(page.getByText(TEXT).filter({ visible: true }).first()).toBeVisible({ timeout: 30_000 })
    await expect(page.getByText(NOBODY.name).filter({ visible: true }).first()).toBeVisible()
    expect(await page.content()).not.toContain("unconfirmed.invalid")
  })
}

test("the ticket mail recipients say that such an account has no address", async ({ page }) => {
  await open(page, "/admin/tickets")
  await page.getByRole("button", { name: "管理接收者" }).click({ timeout: 30_000 })
  await expect(page.getByRole("dialog")).toContainText(TEXT)
  await expect(page.getByRole("dialog")).not.toContainText("unconfirmed.invalid")
})

test("the address of such an account is not offered for editing", async ({ page }) => {
  await open(page, `/admin/users/${USER_ID}`)
  await expect(page.getByTestId("admin-user-header")).toContainText(TEXT, { timeout: 30_000 })
  await page.getByRole("button", { name: "修改邮箱" }).click()
  const input = page.getByRole("dialog").locator("input[type=email]")
  await expect(input).toHaveValue("")
  await input.fill("new@example.test")
  await input.press("Enter")
  await expect(page.getByTestId("admin-user-email-change")).toContainText(TEXT)
})

test("the settings show a new address as unverified, and say when there is none", async ({ page }) => {
  await open(page, "/user/settings", { emailInfo: { email: "new@example.test", verified: false } })
  const profile = page.getByTestId("account-profile")
  await expect(profile).toContainText("new@example.test", { timeout: 30_000 })
  await expect(profile).toContainText("邮箱尚未验证")

  await signIn(page, { userId: "admin-1", name: "Admin", role: "super_admin", emailInfo: { email: "", verified: false } })
  await page.reload()
  await expect(profile).toContainText(TEXT)
  await expect(profile.getByRole("button", { name: "验证邮箱" })).toBeVisible()
})
