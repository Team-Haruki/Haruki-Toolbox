import { expect, test, type Page } from "./test"
import { signIn, visitSignedOut, type SignedInAccount } from "./session"

// The sharing switches and data grants of the user's own game accounts.
const USER = "toolbox-test"
const UID = "7483920184756"
const OTHER_UID = "7483920184757"
const NOW = "2026-12-01T04:00:00Z"

const suite = (on: Record<string, boolean> = {}) => ({ allowPublicApi: false, allowSakura: false, allow8823: false, allowResona: false, ...on })
const mysekai = (on: Record<string, boolean> = {}) => ({ allowPublicApi: false, allow8823: false, allowResona: false, ...on })

interface Binding { server: string; userId: string; verified: boolean; isDefault?: boolean; suite: Record<string, boolean>; mysekai: Record<string, boolean> }
interface Write { path: string; method: string; body: Record<string, unknown> }

/**
 * The bindings routes. `backend: "new"` compares `expected` with what is
 * stored, as the backend after v9.8.2 does; "live" ignores it.
 */
async function openBindings(page: Page, backend: "live" | "new" = "new") {
  const stored: Binding[] = [
    { server: "jp", userId: UID, verified: true, isDefault: true, suite: suite({ allowSakura: true }), mysekai: mysekai() },
    // The backend may still store retired switches: furniture and LunaBot.
    { server: "en", userId: OTHER_UID, verified: true, suite: { ...suite({ allowResona: true }), allowLuna: true }, mysekai: { ...mysekai({ allow8823: true }), allowFixtureApi: true } },
  ]
  const writes: Write[] = []

  await page.clock.setFixedTime(new Date(NOW))
  await page.addInitScript(() => localStorage.setItem("settings", JSON.stringify({ locale: "zh-CN", theme: "light" })))
  await page.route("**/*", (route) => {
    const request = route.request()
    const url = new URL(request.url())
    if (url.host === "127.0.0.1:4173") return route.continue()
    const reply = (status: number, message: string, updatedData?: unknown) => route.fulfill({
      status, contentType: "application/json", body: JSON.stringify({ status, message, updatedData }),
    })
    if (request.method() === "GET") {
      return url.pathname.includes("/game-account-grants") ? reply(200, "ok", { generatedAt: NOW, total: 0, items: [] }) : route.abort()
    }
    const body = (request.postDataJSON() ?? {}) as Record<string, unknown>
    writes.push({ path: url.pathname, method: request.method(), body })
    const binding = stored.find((item) => url.pathname.endsWith(`/game-account/${item.server}/${item.userId}`))
    if (!binding || request.method() !== "PATCH") return reply(200, "ok", {})
    const expected = body.expected as { suite: Record<string, boolean>; mysekai: Record<string, boolean> }
    const changed = Object.entries(expected.suite).some(([key, value]) => (binding.suite[key] ?? false) !== value)
      || Object.entries(expected.mysekai).some(([key, value]) => (binding.mysekai[key] ?? false) !== value)
    if (backend === "new" && changed) return reply(409, "binding settings changed")
    binding.suite = body.suite as Record<string, boolean>
    binding.mysekai = body.mysekai as Record<string, boolean>
    if (body.isDefault) for (const item of stored) item.isDefault = item === binding
    return reply(200, "ok", { gameAccountBindings: stored })
  })
  const me: SignedInAccount = { name: "Ena", userId: USER, gameAccountBindings: stored }
  await signIn(page, me)
  await page.goto("/user/game-account-bindings")
  await expect(page.getByTestId("game-bindings")).toContainText(UID, { timeout: 30_000 })
  return { stored, writes }
}

const row = (page: Page, uid: string) => page.getByTestId("game-bindings").locator("[data-account]").filter({ hasText: uid })

test("saves whole switch objects with the ones that were on screen", async ({ page }) => {
  const { writes } = await openBindings(page)
  // The list counts the switches of the dialog, not the retired ones.
  await expect(row(page, OTHER_UID)).toContainText(/1\/4.*1\/3/)
  await row(page, OTHER_UID).getByRole("button", { name: "编辑" }).click()
  const dialog = page.getByRole("dialog")
  await expect(dialog.getByTestId("binding-permissions-suite")).toContainText("包括生日、设备信息和登录令牌")
  await expect(dialog).not.toContainText("家具")
  await expect(dialog).not.toContainText("LunaBot")
  await dialog.locator("#binding-suite-allowResona").click()
  await dialog.getByRole("button", { name: "保存" }).click()
  await expect(dialog).toBeHidden()

  expect(writes).toEqual([{
    path: `/api/user/${USER}/game-account/en/${OTHER_UID}`,
    method: "PATCH",
    body: {
      suite: suite(),
      mysekai: mysekai({ allow8823: true }),
      expected: { suite: suite({ allowResona: true }), mysekai: mysekai({ allow8823: true }) },
    },
  }])
})

for (const backend of ["live", "new"] as const) {
  test(`a switch turned off elsewhere stays off and the dialog shows it (${backend} backend)`, async ({ page }) => {
    const { stored, writes } = await openBindings(page, backend)
    const readOnOpening = page.waitForResponse(/\/api\/user\/me$/)
    await row(page, UID).getByRole("button", { name: "编辑" }).click()
    const dialog = page.getByRole("dialog")
    await readOnOpening
    await expect(dialog.locator("#binding-suite-allowSakura")).toBeChecked()

    stored[0]!.suite = suite()
    await dialog.locator("#binding-suite-allowResona").click()
    await dialog.getByRole("button", { name: "保存" }).click()
    await expect(page.getByText("已在别处更改")).toBeVisible()
    await expect(dialog.locator("#binding-suite-allowSakura")).not.toBeChecked()
    await expect(dialog.locator("#binding-suite-allowResona")).not.toBeChecked()
    expect(stored[0]!.suite).toEqual(suite())
    expect(writes).toEqual([])

    // Saving what is shown now works.
    await dialog.locator("#binding-suite-allowResona").click()
    await dialog.getByRole("button", { name: "保存" }).click()
    await expect(dialog).toBeHidden()
    expect(stored[0]!.suite).toEqual(suite({ allowResona: true }))
  })

  test(`a list that is out of date opens with the stored switches (${backend} backend)`, async ({ page }) => {
    const { stored } = await openBindings(page, backend)
    stored[0]!.suite = suite()
    await row(page, UID).getByRole("button", { name: "编辑" }).click()
    const dialog = page.getByRole("dialog")
    await expect(dialog.locator("#binding-suite-allowSakura")).not.toBeChecked()

    await dialog.locator("#binding-suite-allowResona").click()
    await dialog.getByRole("button", { name: "保存" }).click()
    await expect(dialog).toBeHidden()
    expect(stored[0]!.suite).toEqual(suite({ allowResona: true }))
  })

  test(`changing the default account leaves every switch alone (${backend} backend)`, async ({ page }) => {
    const { stored, writes } = await openBindings(page, backend)
    // Turned off in another tab after this page loaded its list.
    stored[1]!.suite = suite()
    await row(page, OTHER_UID).getByRole("button", { name: "设为默认账号" }).click()
    await expect(page.getByText("已设为默认账号")).toBeVisible()
    expect(stored[1]).toMatchObject({ isDefault: true, suite: suite(), mysekai: mysekai({ allow8823: true }) })
    expect(writes).toHaveLength(1)
  })
}

test("a switch turned off elsewhere while it is being saved stays off", async ({ page }) => {
  const { stored, writes } = await openBindings(page, "new")
  await row(page, UID).getByRole("button", { name: "编辑" }).click()
  const dialog = page.getByRole("dialog")
  await dialog.locator("#binding-suite-allowResona").click()
  // After the page read the account for the last time, before the update arrives.
  await page.route("**/game-account/**", (route) => {
    stored[0]!.suite = suite()
    return route.fallback()
  }, { times: 1 })
  await dialog.getByRole("button", { name: "保存" }).click()
  await expect(page.getByText("已在别处更改")).toBeVisible()
  await expect(dialog.locator("#binding-suite-allowSakura")).not.toBeChecked()
  expect(stored[0]!.suite).toEqual(suite())
  expect(writes).toHaveLength(1)
})

test("nothing is sent when the stored switches cannot be read", async ({ page }) => {
  const { writes } = await openBindings(page, "live")
  await row(page, UID).getByRole("button", { name: "编辑" }).click()
  const dialog = page.getByRole("dialog")
  await dialog.locator("#binding-suite-allowResona").click()
  await page.route(/\/api\/user\/me$/, (route) => route.fulfill({
    status: 500, contentType: "application/json", body: JSON.stringify({ status: 500, message: "failed to query user" }),
  }))
  await dialog.getByRole("button", { name: "保存" }).click()
  await expect(page.getByText("保存失败")).toBeVisible()
  await expect(dialog.locator("#binding-suite-allowResona")).toBeChecked()
  expect(writes).toEqual([])
})

test("a session that ended while the page was open leads to the sign-in page", async ({ page }) => {
  const { writes } = await openBindings(page, "live")
  await visitSignedOut(page)
  await row(page, OTHER_UID).getByRole("button", { name: "设为默认账号" }).click()
  await page.waitForURL((url) => url.pathname === "/user/login" && url.searchParams.get("reason") === "session-expired")
  expect(writes).toEqual([])
})

test("unbinding says that the uploaded data stays", async ({ page }) => {
  await openBindings(page)
  await row(page, UID).getByRole("button", { name: "删除" }).click()
  await expect(page.getByRole("alertdialog")).toContainText("已上传的数据会保留在服务器")
})

test("a grant says who else it reaches and lasts one year at most", async ({ page }) => {
  await openBindings(page)
  await row(page, UID).getByRole("button", { name: "数据授权" }).click()
  const form = page.getByTestId("grant-form")
  await expect(form.getByTestId("grant-reach")).toContainText("第三方应用")
  await form.locator("#grant-expires-at").click()
  const calendar = page.locator("[data-slot=calendar]")
  await calendar.locator("select").last().selectOption("2027")
  await calendar.locator("select").first().selectOption("12")
  await expect(calendar.getByRole("button", { name: /12月1日/ })).not.toHaveAttribute("data-disabled")
  await expect(calendar.getByRole("button", { name: /12月2日/ })).toHaveAttribute("data-disabled")
})
