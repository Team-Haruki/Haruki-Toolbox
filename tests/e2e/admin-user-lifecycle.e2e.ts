import { expect, test, type Page } from "./test"
import { signIn } from "./session"

const targetId = "1234500001"

// The detail page loads every section with the user, and the list reads the
// site-wide counters from the dashboard statistics; both are mocked so the
// pages under test look like they do against the backend.
type ActionReply = { data?: unknown; status?: number; message?: string }

interface SetupOptions {
  failGameBindings?: boolean
  /** Who looks, and at whom. */
  viewerRole?: "admin" | "super_admin"
  targetRole?: "user" | "admin"
  /** Listed next to the target user. */
  otherUsers?: { userId: string; name: string }[]
  /** Answers a write; `null` lets the default handling (or the abort) have it. */
  onAction?: (method: string, path: string, body: unknown) => ActionReply | null
}

async function setup(page: Page, options: SetupOptions = {}) {
  const writes: unknown[] = []
  const searches: string[] = []
  const viewerRole = options.viewerRole ?? "super_admin"
  let deleted = false
  let failDelete = true
  let failGameBindings = options.failGameBindings === true
  await page.addInitScript(() => {
    localStorage.setItem("settings", JSON.stringify({ locale: "zh-CN" }))
  })
  await page.route("**/*", route => {
    const req = route.request()
    const url = new URL(req.url())
    if (url.host === "127.0.0.1:4173") return route.continue()
    const reply = (data: unknown, status = 200, message = "success") => route.fulfill({ status, contentType: "application/json", body: JSON.stringify({ status, message, updatedData: data }) })
    if (req.method() !== "GET") {
      const answer = options.onAction?.(req.method(), url.pathname.replace("/api/admin/users", ""), req.postDataJSON())
      if (answer) return reply(answer.data ?? null, answer.status, answer.message)
    }
    if (url.pathname === "/api/user/admin-1/get-settings") return reply({ userId: "admin-1", name: "Admin", role: viewerRole })
    if (url.pathname === "/api/admin/tickets") return reply({ items: [], total: 0 })
    if (url.pathname === "/api/admin/statistics/dashboard") {
      return reply({
        generatedAt: "2026-11-10T00:00:00Z",
        users: { total: 51234, banned: 12, admin: 3, superAdmin: 1 },
        bindings: { total: 0, verified: 0, byServer: [] },
        uploads: { windowHours: 24, total: 0, success: 0, failed: 0, totalAllTime: 0, byMethod: [], byDataType: [], byMethodAndDataType: [] },
      })
    }
    if (url.pathname === "/api/admin/statistics/timeseries") {
      const points = Array.from({ length: 14 }, (_, i) => ({ time: `2026-10-${String(28 + i).padStart(2, "0")}T00:00:00Z`, registrations: i + 1, uploads: 0, uploadSuccesses: 0, uploadFailures: 0 }))
      return reply({ generatedAt: "2026-11-10T00:00:00Z", from: points[0]!.time, to: points[13]!.time, bucket: "day", points })
    }
    if (url.pathname === "/api/admin/users") {
      searches.push(url.searchParams.get("q") ?? "")
      const items = deleted ? [] : [{ userId: targetId, name: "社交绑定旧账号", email: "old@example.test", role: "user", banned: false, createdAt: "2026-01-01T00:00:00Z" }, ...(options.otherUsers ?? []).map((user) => ({ ...user, email: "", role: "user", banned: false }))]
      return reply({ items, total: items.length, page: 1, pageSize: 20, totalPages: 1, hasMore: false })
    }
    if (url.pathname === `/api/admin/users/${targetId}/detail`) {
      return deleted ? reply(null, 404, "user not found") : reply({
        userData: {
          userId: targetId, name: "社交绑定旧账号", role: options.targetRole ?? "user", emailInfo: { email: "old@example.test", verified: true },
          gameAccountBindings: [{ server: "jp", userId: "7412589630147852", verified: true, isDefault: true }],
          authorizeSocialPlatformInfo: [],
        },
        banned: false,
        createdAt: "2026-01-01T00:00:00Z",
        activitySummary: { windowHours: 24, from: "2026-11-09T00:00:00Z", to: "2026-11-10T00:00:00Z", systemLogTotal: 7, uploadLogTotal: 8, uploadSuccess: 6, uploadFailure: 2, lastSystemLog: "2026-11-09T22:00:00Z" },
      })
    }
    if (url.pathname === `/api/admin/users/${targetId}/activity`) {
      return reply({
        generatedAt: "2026-11-10T00:00:00Z", userId: targetId, from: "2026-11-03T00:00:00Z", to: "2026-11-10T00:00:00Z", systemLogLimit: 50, uploadLogLimit: 50,
        summary: { systemLogTotal: 1, uploadLogTotal: 0, uploadSuccess: 0, uploadFailure: 0 },
        systemLogs: [{ id: 1, eventTime: "2026-11-09T22:00:00Z", action: "user.login", result: "success", actorUserId: targetId, method: "POST", path: "/api/user/login" }],
        uploadLogs: [],
      })
    }
    if (url.pathname === `/api/admin/users/${targetId}/oauth-authorizations`) return reply({ total: 0, items: [] })
    if (url.pathname === `/api/admin/users/${targetId}/game-account-bindings`) {
      if (failGameBindings) return reply(null, 500, "failed to query bindings")
      return reply({ total: 2, items: [{ server: "jp", userId: "7412589630147852", verified: true, isDefault: true }, { server: "cn", userId: "1002003004", verified: false, isDefault: false }] })
    }
    if (url.pathname === `/api/admin/users/${targetId}/social-platform`) return reply({ exists: false })
    if (url.pathname === `/api/admin/users/${targetId}/authorized-social-platforms`) return reply({ total: 0, items: [] })
    if (url.pathname === `/api/admin/users/${targetId}/permanent` && req.method() === "DELETE") {
      writes.push(req.postDataJSON())
      if (failDelete) return reply(null, 503, "identity cleanup unavailable; retry deletion")
      deleted = true
      return reply({ userId: targetId, deleted: true })
    }
    return route.abort()
  })
  await signIn(page, { userId: "admin-1", name: "Admin", role: viewerRole })
  return { writes, searches, recover: () => { failDelete = false }, recoverGameBindings: () => { failGameBindings = false } }
}

async function horizontalOverflow(page: Page) {
  return page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
}

test.describe("admin user pages", () => {
  test.describe.configure({ timeout: 60_000 })
  for (const width of [390, 1440]) {
    test(`requires the exact ID and preserves failed confirmation at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 950 })
      const env = await setup(page)
      await page.goto(`/admin/users/${targetId}`)
      await page.getByRole("button", { name: "永久删除", exact: true }).click()
      const dialog = page.getByRole("alertdialog")
      await expect(dialog).toContainText("此操作无法恢复")
      const confirm = dialog.getByRole("button", { name: "永久删除", exact: true })
      await expect(confirm).toBeDisabled()
      const input = dialog.getByLabel(`输入用户 ID ${targetId} 以确认`)
      await input.fill("wrong-id")
      await expect(confirm).toBeDisabled()
      expect(env.writes).toHaveLength(0)
      await input.fill(targetId)
      await confirm.click()
      await expect(dialog.getByRole("alert")).toBeVisible()
      await expect(dialog).toBeVisible()
      expect(env.writes).toEqual([{ confirmUserId: targetId }])
      env.recover()
      await confirm.click()
      await expect(page).toHaveURL(/\/admin\/users$/)
      await expect(page.getByText("暂无用户数据")).toBeVisible()
      expect(env.writes).toHaveLength(2)
    })
  }

  test("passes a social account search to the user list API", async ({ page }) => {
    const env = await setup(page)
    await page.goto("/admin/users")
    const search = page.getByPlaceholder("搜索用户名、邮箱、用户 ID 或社交账号…")
    await search.fill("123456789")
    await search.press("Enter")
    await expect.poll(() => env.searches.includes("123456789")).toBe(true)
    await expect(page.getByText("社交绑定旧账号", { exact: true })).toBeVisible()
    expect(env.writes).toHaveLength(0)
  })

  test("leads the list with site-wide counters and the list's own total", async ({ page }) => {
    await setup(page)
    await page.goto("/admin/users")
    const stats = page.getByTestId("admin-users-stats")
    // Site-wide, from the dashboard statistics: 51,234 accounts, 3 admins + 1 super admin, 12 banned.
    await expect(stats.locator("[data-stat=total]")).toContainText("51,234")
    await expect(stats.locator("[data-stat=staff]")).toContainText("超级管理员 1 · 管理员 3")
    await expect(stats.locator("[data-stat=banned]")).toContainText("12")
    await expect(stats.locator("[data-stat=banned]")).toContainText("<0.1%")
    // The list's total, and what it leaves out.
    await expect(stats.locator("[data-stat=list]")).toContainText("不含你自己的账号")
    await expect(stats.locator("[data-stat=list] [data-slot=admin-animated-number]")).toHaveText("1")
    // Counted from the rows on screen, and labelled so.
    await expect(page.getByTestId("admin-users-page-summary")).toContainText("本页 1 人")
  })

  for (const width of [390, 1440]) {
    test(`shows every section of a user without overflowing at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 950 })
      const env = await setup(page, { failGameBindings: true })
      await page.goto(`/admin/users/${targetId}`)
      await expect(page.getByTestId("admin-user-header")).toContainText("社交绑定旧账号")

      // A section that failed to load says so in place and can be retried on its own.
      const gameBindings = page.getByTestId("admin-user-game-bindings")
      await expect(gameBindings.getByRole("alert")).toBeVisible()
      // Until the section answers, the tile counts what the detail response listed.
      const gameTile = page.locator("[data-stat=game-bindings] [data-slot=admin-animated-number]")
      await expect(gameTile).toHaveText("1")
      env.recoverGameBindings()
      await gameBindings.getByRole("button", { name: "重试" }).click()
      await expect(gameBindings.locator("[data-binding]")).toHaveCount(2)
      await expect(gameTile).toHaveText("2")

      // The activity window of the detail response: 8 uploads, 6 of them successful.
      await expect(page.locator("[data-stat=uploads]")).toContainText("成功 6 · 失败 2")
      await expect(page.getByTestId("admin-user-activity")).toContainText("user.login")
      expect(await horizontalOverflow(page)).toBe(0)

      await page.goto("/admin/users")
      await expect(page.getByText("社交绑定旧账号", { exact: true })).toBeVisible()
      expect(await horizontalOverflow(page)).toBe(0)
    })
  }

  test("names who a batch ban left out and keeps them selected", async ({ page }) => {
    const bodies: unknown[] = []
    await setup(page, {
      otherUsers: [{ userId: "1234500002", name: "清理失败的用户" }, { userId: "1234500003", name: "已不存在的用户" }],
      onAction: (method, path, body) => {
        if (method !== "POST" || path !== "/batch-ban") return null
        bodies.push(body)
        if (bodies.length === 2) {
          return { data: { action: "ban", total: 1, success: 1, failed: 0, results: [{ userId: "1234500002", success: true }] } }
        }
        // The backend counts the second user as a success: only its code and message say otherwise.
        return { data: {
          action: "ban", total: 3, success: 2, failed: 1, incomplete: 1,
          results: [
            { userId: targetId, success: true },
            { userId: "1234500002", success: true, code: "access_cleanup_failed", message: "user banned, but failed to clear user sessions" },
            { userId: "1234500003", success: false, code: "user_not_found", message: "user not found" },
          ],
        } }
      },
    })
    await page.goto("/admin/users")
    await page.getByRole("checkbox", { name: "全选本页" }).click()
    await page.getByTestId("admin-users-batch").getByRole("button", { name: "批量封禁" }).click()
    await page.getByRole("alertdialog").getByRole("button", { name: "确认封禁" }).click()

    const result = page.getByTestId("admin-batch-result")
    await expect(result).toContainText("批量封禁没有全部完成")
    await expect(result).toContainText("成功 1 · 失败 1 · 未全部完成 1")
    await expect(result.locator("[data-problem='1234500003']")).toContainText("已不存在的用户")
    await expect(result.locator("[data-problem='1234500003']")).toContainText("用户不存在，可能已被删除")
    await expect(result.locator("[data-problem='1234500002']")).toContainText("登录会话没有注销")
    await expect(result.locator(`[data-problem='${targetId}']`)).toHaveCount(0)
    await expect(page.getByText(/已批量封禁/)).toHaveCount(0)
    expect(bodies).toEqual([{ userIds: [targetId, "1234500002", "1234500003"] }])

    // Only the failed user is still selected, ready for a retry.
    await expect(page.getByTestId("admin-users-batch")).toContainText("已选 1 个用户")
    await expect(page.getByRole("checkbox", { name: "选择 已不存在的用户" })).toBeChecked()

    // Banning again repeats the clean-up; the user who is gone cannot be banned however often one tries.
    await result.getByRole("button", { name: "再试一次（1 个用户）" }).click()
    await expect(page.getByText(/已批量封禁/)).toBeVisible()
    await expect(result).toHaveCount(0)
    expect(bodies[1]).toEqual({ userIds: ["1234500002"] })
  })

  test("keeps the list of a batch ban when another try is refused", async ({ page }) => {
    let tries = 0
    await setup(page, {
      onAction: (_method, path) => {
        if (path !== "/batch-ban") return null
        return ++tries > 1 ? { data: null, status: 500 } : { data: {
          action: "ban", total: 1, success: 1, failed: 0, incomplete: 1,
          results: [{ userId: targetId, success: true, code: "access_cleanup_failed", message: "user banned, but failed to clear user sessions and revoke oauth tokens" }],
        } }
      },
    })
    await page.goto("/admin/users")
    await page.getByRole("checkbox", { name: "全选本页" }).click()
    await page.getByTestId("admin-users-batch").getByRole("button", { name: "批量封禁" }).click()
    await page.getByRole("alertdialog").getByRole("button", { name: "确认封禁" }).click()

    const result = page.getByTestId("admin-batch-result")
    await expect(result).toContainText("成功 0 · 未全部完成 1")
    await expect(result).toContainText("登录会话没有注销，第三方应用的授权也没有撤销")
    const retry = result.getByRole("button", { name: "再试一次（1 个用户）" })
    await retry.click()
    await expect(page.locator("[data-sonner-toast][data-type=error]")).toBeVisible()
    await expect(retry).toBeEnabled()
    await result.getByRole("button", { name: "关闭" }).click()
    await expect(result).toHaveCount(0)
  })

  // The dialog of the batch is open until the list has reloaded, and goes with the page.
  for (const { leaves, reply, tells } of [
    { leaves: "during the reload after it", reply: [{ total: 1, success: 0, failed: 1, results: [{ userId: targetId, success: false, code: "user_not_found" }] }, 200], tells: ["warning", "批量封禁没有全部完成", "成功 0 · 失败 1"] },
    { leaves: "before it answers", reply: [{ total: 1, success: 0, failed: 1, results: [{ userId: targetId, success: false, code: "user_not_found" }] }, 200], tells: ["warning", "批量封禁没有全部完成", "成功 0 · 失败 1"] },
    { leaves: "before it fails", reply: [null, 500], tells: ["error", "确认批量封禁", "failed to ban users"] },
  ] as const) {
    test(`still tells what became of a batch ban when the admin leaves ${leaves}`, async ({ page }) => {
      await setup(page)
      let listAnswers = true
      let answer = () => undefined as unknown
      await page.route(/\/api\/admin\/users\?/, (route) => listAnswers ? route.fallback() : undefined)
      await page.route("**/api/admin/users/batch-ban", async (route) => {
        await new Promise((resolve) => { answer = () => resolve(undefined) })
        const [updatedData, status] = reply
        await route.fulfill({ status, contentType: "application/json", body: JSON.stringify({ status, message: status === 200 ? "ok" : "failed to ban users", updatedData }) })
      })
      await page.goto(`/admin/users/${targetId}`)
      await page.getByRole("button", { name: "返回用户列表" }).click()
      await page.getByRole("checkbox", { name: "全选本页" }).click()
      await page.getByTestId("admin-users-batch").getByRole("button", { name: "批量封禁" }).click()
      const request = page.waitForRequest(/\/batch-ban$/)
      await page.getByRole("alertdialog").getByRole("button", { name: "确认封禁" }).click()
      await request

      const toast = page.locator("[data-sonner-toast]")
      if (leaves === "during the reload after it") {
        listAnswers = false
        const reload = page.waitForRequest(/\/api\/admin\/users\?/)
        answer()
        await reload
        await expect(toast).toHaveCount(0)
      }
      await page.goBack()
      await expect(page).toHaveURL(new RegExp(`/admin/users/${targetId}$`))
      await expect(page.getByRole("alertdialog")).toHaveCount(0)
      answer()
      const [type, title, description] = tells
      await expect(toast).toHaveCount(1)
      await expect(toast).toHaveAttribute("data-type", type)
      await expect(toast).toContainText(title)
      await expect(toast).toContainText(description)
    })
  }

  test("warns when a forced logout could not clear the sessions", async ({ page }) => {
    await setup(page, {
      onAction: (_method, path) => path === `/${targetId}/force-logout` ? { data: { userId: targetId, clearedSessions: false } } : null,
    })
    await page.goto(`/admin/users/${targetId}`)
    await page.getByRole("button", { name: "强制登出", exact: true }).click()
    await page.getByRole("alertdialog").getByRole("button", { name: "确认登出" }).click()
    await expect(page.getByText("强制登出可能没有完成")).toBeVisible()
    await expect(page.getByText("已强制登出")).toHaveCount(0)
  })

  // What was left undone is in the answer of a request that succeeded.
  for (const { action, reply, confirm, title, detail, success } of [
    {
      action: "ban", reply: { clearedSessions: false, revokedOAuthTokens: true },
      confirm: ["封禁", "确认"], title: "已封禁，但清理没有完成", detail: "登录会话没有注销", success: "已封禁用户",
    },
    {
      action: "ban", reply: { clearedSessions: true, revokedOAuthTokens: false },
      confirm: ["封禁", "确认"], title: "已封禁，但清理没有完成", detail: "第三方应用的授权没有撤销", success: "已封禁用户",
    },
    {
      action: "reset-password", reply: { forceLogout: true, clearedSessions: false },
      confirm: ["重置密码", "确认重置"], title: "密码已重置，但用户可能仍处于登录状态", detail: "没能确认登录会话已注销", success: null,
    },
  ] as const) {
    test(`warns about what a ${action} left undone: ${JSON.stringify(reply)}`, async ({ page }) => {
      await setup(page, { onAction: (_method, path) => path === `/${targetId}/${action}` ? { data: { userId: targetId, ...reply } } : null })
      await page.goto(`/admin/users/${targetId}`)
      await page.getByRole("button", { name: confirm[0], exact: true }).click()
      await page.getByRole("alertdialog").getByRole("button", { name: confirm[1], exact: true }).click()
      const warning = page.locator("[data-sonner-toast][data-type=warning]")
      await expect(warning).toContainText(`社交绑定旧账号：${title}`)
      await expect(warning).toContainText(detail)
      if (success) await expect(page.getByText(success, { exact: true })).toHaveCount(0)
    })
  }

  // Writes to these blocks answer 403 for an ordinary admin.
  for (const { viewerRole, targetRole, changes } of [
    { viewerRole: "admin", targetRole: "admin", changes: false },
    { viewerRole: "admin", targetRole: "user", changes: true },
    { viewerRole: "super_admin", targetRole: "admin", changes: true },
  ] as const) {
    test(`${viewerRole} ${changes ? "changes" : "only looks at"} the account of a ${targetRole}`, async ({ page }) => {
      await setup(page, { viewerRole, targetRole })
      await page.route(`**/api/admin/users/${targetId}/social-platform`, (route) => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ status: 200, message: "ok", updatedData: { exists: true, socialPlatform: { platform: "qq", userId: "10001", verified: true } } }) }))
      await page.route(`**/api/admin/users/${targetId}/oauth-authorizations`, (route) => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ status: 200, message: "ok", updatedData: { total: 1, items: [{ consentRequestId: "c1", clientId: "bot", clientName: "Haruki Bot", scopes: [] }] } }) }))
      await page.goto(`/admin/users/${targetId}`)
      await expect(page.locator("[data-binding]")).toHaveCount(2)
      await expect(page.getByTestId("admin-user-oauth")).toContainText("Haruki Bot")
      await expect(page.getByTestId("admin-user-social")).toContainText("10001")

      await expect(page.getByTestId("admin-user-view-only")).toHaveCount(changes ? 0 : 1)
      const buttons = {
        header: page.getByTestId("admin-user-header").getByRole("button", { name: /^(封禁|强制登出|重置密码|永久删除|修改邮箱)$/ }),
        social: page.getByTestId("admin-user-social").getByRole("button"),
        authorized: page.getByTestId("admin-user-authorized-socials").getByRole("button"),
        game: page.getByTestId("admin-user-game-bindings").getByRole("button"),
        oauth: page.getByTestId("admin-user-oauth").getByRole("button"),
      }
      const counts = Object.fromEntries(await Promise.all(Object.entries(buttons).map(async ([key, locator]) => [key, await locator.count()])))
      expect(counts).toEqual(changes
        ? { header: 5, social: 2, authorized: 1, game: 5, oauth: 1 }
        : { header: 0, social: 0, authorized: 0, game: 0, oauth: 0 })

      const account = page.getByTestId("admin-user-account")
      const allowCN = account.getByRole("switch")
      if (changes) {
        await expect(allowCN).toBeEnabled()
        await expect(account).toContainText("暂无上传码")
      } else {
        await expect(page.getByTestId("admin-user-view-only")).toHaveText("只有超级管理员可以修改管理员账号")
        await expect(allowCN).toBeDisabled()
        // Whether there is a code is not known: the backend leaves it out.
        await expect(account).not.toContainText("上传码")
      }
    })
  }

  test("does not call a password or an address changed that may not have lasted", async ({ page }) => {
    let email = "old@example.test"
    const addresses: unknown[] = []
    await setup(page, {
      onAction: (_method, path, body) => {
        if (path === `/${targetId}/reset-password`) return { data: { userId: targetId, forceLogout: true, clearedSessions: true, temporaryPassword: "0f1e2d3c4b5a6978", changeUnconfirmed: true } }
        if (path !== `/${targetId}/email`) return null
        addresses.push(body)
        email = "new@example.test"
        return { data: { userId: targetId, email, verified: false, ...(addresses.length === 1 ? { changeUnconfirmed: true } : {}) }, message: "user email updated" }
      },
    })
    await page.route(`**/api/admin/users/${targetId}/detail`, (route) => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ status: 200, message: "ok", updatedData: { userData: { userId: targetId, name: "社交绑定旧账号", role: "user", emailInfo: { email, verified: true } }, banned: false } }) }))
    await page.goto(`/admin/users/${targetId}`)
    const warning = page.locator("[data-sonner-toast][data-type=warning]")

    await page.getByRole("button", { name: "重置密码", exact: true }).click()
    await page.getByRole("alertdialog").getByRole("button", { name: "确认重置" }).click()
    await expect(page.getByTestId("admin-user-temporary-password")).toHaveText("0f1e2d3c4b5a6978")
    await expect(warning).toContainText("密码可能没有重置")
    await page.getByRole("button", { name: "我已保存" }).click()
    await warning.getByRole("button", { name: "关闭" }).click()

    const changeEmail = async () => {
      await page.getByRole("button", { name: "修改邮箱" }).click()
      await page.getByRole("dialog").getByLabel("新邮箱地址").fill("new@example.test")
      await page.getByRole("dialog").getByRole("button", { name: "确认修改" }).click()
      await page.getByRole("alertdialog").getByRole("button", { name: "确认修改" }).click()
    }
    await changeEmail()
    await expect(warning).toContainText("邮箱可能没有更新")
    await expect(page.getByText("邮箱已更新", { exact: true })).toHaveCount(0)
    await expect(page.getByTestId("admin-user-header")).toContainText("new@example.test")

    // The same address again, although the page shows it as the current one.
    await changeEmail()
    await expect(page.getByText("邮箱已更新", { exact: true })).toBeVisible()
    expect(addresses).toEqual(Array(2).fill({ email: "new@example.test" }))
  })

  test("warns when an e-mail change could not clear the sessions", async ({ page }) => {
    await setup(page, {
      onAction: (_method, path) => path === `/${targetId}/email` ? { data: { userId: targetId, email: "new@example.test", verified: false }, message: "user email updated, but failed to clear user sessions" } : null,
    })
    await page.goto(`/admin/users/${targetId}`)
    await page.getByRole("button", { name: "修改邮箱" }).click()
    await page.getByRole("dialog").getByLabel("新邮箱地址").fill("new@example.test")
    await page.getByRole("dialog").getByRole("button", { name: "确认修改" }).click()
    await page.getByRole("alertdialog").getByRole("button", { name: "确认修改" }).click()
    await expect(page.locator("[data-sonner-toast][data-type=warning]")).toContainText("邮箱已更新，但用户可能仍处于登录状态")
    await expect(page.getByText("邮箱已更新", { exact: true })).toHaveCount(0)
  })

  test("says who cannot become an admin yet and how an account still signs in after a new address", async ({ page }) => {
    await setup(page, {
      onAction: (_method, path) => {
        if (path === `/${targetId}/role`) return { status: 409, message: "target user has no second factor" }
        if (path !== `/${targetId}/email`) return null
        return { data: { userId: targetId, email: "new@example.test", verified: false, remainingSignInMethods: ["oidc", "password", "totp"] }, message: "user email updated" }
      },
    })
    await page.goto(`/admin/users/${targetId}`)

    await page.getByRole("combobox", { name: "角色" }).click()
    await page.getByRole("option", { name: "管理员", exact: true }).click()
    const confirmation = page.getByRole("alertdialog")
    await confirmation.getByRole("button").last().click()
    await expect(confirmation.getByRole("alert")).toContainText("对方要先在账号设置里启用两步验证")
    await page.keyboard.press("Escape")
    await expect(confirmation).toHaveCount(0)

    await page.getByRole("button", { name: "修改邮箱" }).click()
    await page.getByRole("dialog").getByLabel("新邮箱地址").fill("new@example.test")
    await page.getByRole("dialog").getByRole("button", { name: "确认修改" }).click()
    await confirmation.getByRole("button", { name: "确认修改" }).click()
    const success = page.locator("[data-sonner-toast][data-type=success]")
    await expect(success).toContainText("邮箱已更新")
    const note = "原来的登录方式仍然有效：第三方账号、密码。如果账号被盗，请再重置密码。"
    await expect(success).toContainText(note)

    // Also when the page cannot load the account again after the change.
    await page.route(`**/api/admin/users/${targetId}/detail`, (route) => route.fulfill({ status: 500, contentType: "application/json", body: "{}" }))
    await page.getByRole("button", { name: "修改邮箱" }).click()
    await page.getByRole("dialog").getByLabel("新邮箱地址").fill("newer@example.test")
    await page.getByRole("dialog").getByRole("button", { name: "确认修改" }).click()
    await confirmation.getByRole("button", { name: "确认修改" }).click()
    const warning = page.locator("[data-sonner-toast][data-type=warning]")
    await expect(warning).toContainText("操作成功，但有后续异常")
    await expect(warning).toContainText(note)
  })

  test("says that a temporary password was lost when the admin leaves before or after it arrives", async ({ page }) => {
    await setup(page)
    let answer = () => undefined as unknown
    await page.route(`**/api/admin/users/${targetId}/reset-password`, async (route) => {
      await new Promise((resolve) => { answer = () => resolve(undefined) })
      await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ status: 200, message: "ok", updatedData: { userId: targetId, forceLogout: true, clearedSessions: true, temporaryPassword: "0f1e2d3c4b5a6978" } }) })
    })
    const startReset = async () => {
      await page.getByText("社交绑定旧账号", { exact: true }).click()
      await page.getByRole("button", { name: "重置密码", exact: true }).click()
      const request = page.waitForRequest(/\/reset-password$/)
      await page.getByRole("alertdialog").getByRole("button", { name: "确认重置" }).click()
      await request
    }
    const warning = page.locator("[data-sonner-toast][data-type=warning]")

    await page.goto("/admin/users")
    await startReset()
    await page.goBack()
    await expect(page).toHaveURL(/\/admin\/users$/)
    await expect(warning).toHaveCount(0)
    answer()
    await expect(warning).toContainText("社交绑定旧账号：密码已重置，但临时密码不再显示")
    await warning.getByRole("button", { name: "关闭" }).click()
    await expect(warning).toHaveCount(0)

    // With the password on screen, the way back closes its dialog as well.
    await startReset()
    answer()
    await expect(page.getByTestId("admin-user-temporary-password")).toBeVisible()
    await page.goBack()
    await expect(warning).toContainText("社交绑定旧账号：密码已重置，但临时密码不再显示")
    await expect(page.locator("body")).not.toContainText("0f1e2d3c4b5a6978")
  })

  test("shows the temporary password of a reset once", async ({ page }) => {
    let withPassword = true
    await setup(page, {
      onAction: (_method, path) => path === `/${targetId}/reset-password`
        ? { data: { userId: targetId, forceLogout: true, clearedSessions: true, ...(withPassword ? { temporaryPassword: "0f1e2d3c4b5a6978" } : {}) } }
        : null,
    })
    await page.goto(`/admin/users/${targetId}`)
    const reset = async () => {
      await page.getByRole("button", { name: "重置密码", exact: true }).click()
      await page.getByRole("alertdialog").getByRole("button", { name: "确认重置" }).click()
    }
    await reset()
    const password = page.getByTestId("admin-user-temporary-password")
    await expect(password).toHaveText("0f1e2d3c4b5a6978")
    await page.keyboard.press("Escape")
    await expect(password).toBeVisible()
    await page.getByRole("button", { name: "我已保存" }).click()
    await expect(password).toHaveCount(0)
    await expect(page.locator("body")).not.toContainText("0f1e2d3c4b5a6978")

    // A backend that keeps the password to itself: say how the user gets back in.
    withPassword = false
    await reset()
    await expect(page.getByText("用户需要通过邮箱找回来设置新密码")).toBeVisible()
    await expect(password).toHaveCount(0)
  })

  test("confirms an e-mail change with both addresses and re-authenticates", async ({ page }) => {
    const writes: string[] = []
    let reauthenticated = false
    await setup(page, {
      onAction: (method, path, body) => {
        if (path !== `/${targetId}/email`) return null
        writes.push(`${method} ${JSON.stringify(body)}`)
        return reauthenticated
          ? { data: { userId: targetId, email: "new@example.test", verified: false }, message: "user email updated" }
          : { status: 403, message: "reauthentication required" }
      },
    })
    await page.route("**/api/admin/me/reauth", (route) => {
      reauthenticated = true
      return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ status: 200, message: "ok", updatedData: { reauthenticatedAt: "2026-11-10T00:00:00Z" } }) })
    })
    await page.goto(`/admin/users/${targetId}`)
    await page.getByRole("button", { name: "修改邮箱" }).click()
    const form = page.getByRole("dialog")
    await expect(form).toContainText("old@example.test")
    await form.getByLabel("新邮箱地址").fill("OLD@example.test")
    await form.getByRole("button", { name: "确认修改" }).click()
    await expect(form).toContainText("新地址与当前邮箱相同")
    await form.getByLabel("新邮箱地址").fill("new@example.test")
    await form.getByRole("button", { name: "确认修改" }).click()

    const change = page.getByTestId("admin-user-email-change")
    await expect(change).toContainText("old@example.test")
    await expect(change).toContainText("new@example.test")
    expect(writes).toHaveLength(0)
    await page.getByRole("alertdialog").getByRole("button", { name: "确认修改" }).click()

    await page.getByLabel("当前密码").fill("admin password")
    await page.getByRole("button", { name: "验证并继续" }).click()
    await expect(page.getByText("邮箱已更新")).toBeVisible()
    await expect(change).toHaveCount(0)
    await expect(page.getByRole("dialog")).toHaveCount(0)
    expect(writes).toEqual(Array(2).fill('PUT {"email":"new@example.test"}'))
  })

  test("adds an authorized social account in a free slot", async ({ page }) => {
    const accounts = [{ platformId: 1, platform: "qq", userId: "10001", comment: "", allowFastVerification: false }]
    const writes: string[] = []
    await setup(page, {
      onAction: (method, path, body) => {
        const slot = path.match(/\/authorized-social-platforms\/(\d+)$/)?.[1]
        if (method !== "PUT" || !slot) return null
        writes.push(`${slot} ${JSON.stringify(body)}`)
        accounts.push({ platformId: Number(slot), allowFastVerification: false, ...(body as { platform: string; userId: string; comment: string }) })
        return { data: { userId: targetId, platformId: Number(slot), created: true } }
      },
    })
    await page.route(`**/api/admin/users/${targetId}/authorized-social-platforms`, (route) => route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ status: 200, message: "success", updatedData: { total: accounts.length, items: accounts } }),
    }))
    await page.goto(`/admin/users/${targetId}`)
    const section = page.getByTestId("admin-user-authorized-socials")
    await expect(section).toContainText("10001")
    // Someone else adds one after the page has loaded the list: its slot must not be reused.
    accounts.push({ platformId: 2, platform: "discord", userId: "20002", comment: "", allowFastVerification: false })
    await section.getByRole("button", { name: "添加授权" }).click()
    const dialog = page.getByRole("dialog")
    await dialog.getByLabel("用户 ID").fill("30003")
    await dialog.getByRole("button", { name: "保存" }).click()
    await expect(page.getByText("授权社交平台已保存")).toBeVisible()
    await expect(section).toContainText("30003")
    await expect(section).toContainText("20002")
    expect(writes).toEqual(['3 {"platform":"qq","userId":"30003","comment":""}'])
  })
})
