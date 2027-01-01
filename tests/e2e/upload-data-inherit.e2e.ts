import { countDocumentLoads, hideForLong, isUpdateHeld, mockBuildInfo, NEWER_BUILD, UPDATE_PROMPT, type BuildInfoPayload } from "./app-update"
import { signIn as signInAs, visitSignedOut } from "./session"
import { expect, test, type Page, type Route, type WebSocketRoute } from "./test"

// The transfer-code upload runs as a backend job followed over a ticketed
// WebSocket (docs/inherit-jobs.md in the backend). Every backend call is
// mocked here: HTTP through page.route, the job socket through
// page.routeWebSocket.

const API_HOST = "127.0.0.1:9"
const JOB_ID = "6f1f8f8e-1111-4c4c-8888-000000000001"
const STEPS = [
  "bootstrap", "preview", "awaiting_confirm", "execute", "vault_store_credential", "login",
  "issue_new_code", "vault_store_code", "fetch_suite", "fetch_mysekai", "upload", "done",
] as const
type Step = (typeof STEPS)[number]

// A 1 x 1 JPEG, standing in for a screencast frame of the challenge.
const FRAME_JPEG = "/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA="

const NEW_CODE = { inherit_id: "NEWCODE987654321", password: "Rnd0mPassw0rd", expires_at: new Date(Date.now() + 24 * 3_600_000).toISOString() }

function job(status: string, stepStatus: Partial<Record<Step, string>>, extra: Record<string, unknown> = {}) {
  const now = new Date().toISOString()
  return {
    id: JOB_ID,
    server: "en",
    upload_type: "suite",
    new_password_mode: "random",
    status,
    current_step: STEPS.filter((step) => stepStatus[step] && stepStatus[step] !== "pending").at(-1) ?? "bootstrap",
    steps: STEPS.map((name) => {
      const value = stepStatus[name] ?? "pending"
      return {
        name,
        status: value,
        ...(value !== "pending" && value !== "skipped" ? { started_at: now } : {}),
        ...(value === "done" || value === "failed" ? { finished_at: now } : {}),
        ...(name === "bootstrap" && value === "done"
          ? { substeps: [{ name: "cookies", status: "done", at: now }, { name: "version", status: "done", at: now }] }
          : {}),
      }
    }),
    unlock: { kind: "password", initialized: true },
    created_at: now,
    updated_at: now,
    ...extra,
  }
}

const PREVIEW = {
  nickname: "Miku",
  rank: 150,
  game_user_id_masked: "16*************363",
  transfer_restriction: {
    is_restrict_device_transfer: true,
    restrict_end_at: 4_102_444_800_000,
    rest_transfer_count: 2,
    is_world_bloom_chapter: false,
    restrict_rank: 0,
    game_character_id: 0,
  },
}

const AWAITING = () => job("awaiting_confirm", { bootstrap: "done", preview: "done", awaiting_confirm: "running" }, {
  preview: PREVIEW,
  confirm_deadline: new Date(Date.now() + 5 * 60_000).toISOString(),
})

const AFTER_CODE = () => job("running", {
  bootstrap: "done", preview: "done", awaiting_confirm: "done", execute: "done", vault_store_credential: "done",
  login: "done", issue_new_code: "done", vault_store_code: "done", fetch_suite: "running",
}, { preview: PREVIEW, new_code: NEW_CODE, vault_entry_id: "entry-1" })

const FAILED_AFTER_CODE = () => job("failed", {
  bootstrap: "done", preview: "done", awaiting_confirm: "done", execute: "done", vault_store_credential: "done",
  login: "done", issue_new_code: "done", vault_store_code: "done", fetch_suite: "failed",
}, {
  preview: PREVIEW,
  new_code: NEW_CODE,
  vault_entry_id: "entry-1",
  code_state: "used",
  error: { code: "fetch_failed", message: "获取游戏数据失败" },
  finished_at: new Date().toISOString(),
})

function envelope(updatedData: unknown, status = 200, message = "ok") {
  return { status, contentType: "application/json", body: JSON.stringify({ status, message, updatedData }) }
}

function problem(status: number, code: string, message = code) {
  return envelope({ code }, status, message)
}

async function signIn(page: Page, extra: { legacyInherit?: boolean; activeJob?: boolean } = {}) {
  await page.addInitScript(({ legacyInherit, activeJob, jobId }) => {
    if (legacyInherit) {
      localStorage.setItem("haruki_inherit", JSON.stringify({
        inherit_id: "ABCDEFGH12345678", inherit_password: "old-secret", server: "en", type: "suite", timestamp: Date.now(),
      }))
    }
    if (activeJob) {
      localStorage.setItem("haruki_inherit_job", JSON.stringify({ jobId, userId: "toolbox-test", createdAt: Date.now(), codeAcknowledged: false }))
    }
  }, { legacyInherit: extra.legacyInherit ?? false, activeJob: extra.activeJob ?? false, jobId: JOB_ID })
  await signInAs(page, { name: "Inherit test", userId: "toolbox-test", gameAccountBindings: [] })
}

type ApiHandler = (route: Route, url: URL, method: string) => Promise<void> | void

interface VaultMock {
  entries: Record<string, unknown>[]
  initialized: boolean
  /** What the account opens the vault with; "password" when left out. */
  kind?: "password" | "pin"
}

/** Routes the job and vault endpoints; `extra` answers first and returns true when it handled the call. */
async function mockApi(page: Page, options: { snapshot?: () => unknown; vault?: VaultMock; extra?: ApiHandler } = {}) {
  const calls: { method: string; path: string; body: unknown }[] = []
  const vault = options.vault ?? { entries: [], initialized: true }
  await page.route("**/*", async (route) => {
    const request = route.request()
    const url = new URL(request.url())
    if (url.host === "127.0.0.1:4173") return route.continue()
    if (url.host !== API_HOST) return route.abort()
    const method = request.method()
    const path = url.pathname
    // `signIn` answers it.
    if (path === "/api/user/me") return route.fallback()
    let body: unknown
    try {
      body = request.postDataJSON()
    } catch {
      body = request.postData()
    }
    calls.push({ method, path, body })
    const handled = options.extra?.(route, url, method)
    if (handled) {
      await handled
      return
    }
    if (path === "/api/inherit/vault/key") {
      const kind = vault.kind ?? "password"
      return route.fulfill(envelope(vault.initialized
        ? { initialized: true, kind, key_version: 1 }
        : { initialized: false, kind, identity_has_password: kind === "password" }))
    }
    if (path === "/api/inherit/vault/entries" && method === "GET") {
      return route.fulfill(envelope(vault.entries))
    }
    if (path === `/api/inherit/jobs/${JOB_ID}/ws-ticket`) {
      return route.fulfill(envelope({ ticket: "ticket-1", expires_in: 30 }))
    }
    if (path === `/api/inherit/jobs/${JOB_ID}` && method === "GET") {
      return route.fulfill(envelope(options.snapshot ? options.snapshot() : AWAITING()))
    }
    return route.abort()
  })
  return calls
}

async function fillForm(page: Page, password: string) {
  await page.locator("#inherit-id").fill("ABCDEFGH12345678")
  await page.locator("#inherit-password").fill(password)
}

async function selectGlobalServer(page: Page) {
  await page.locator("#upload-data-inherit-form").getByRole("combobox").first().click()
  await page.getByRole("option", { name: /国际服|Global|EN/ }).click()
}

test.describe("transfer-code upload", () => {
  test("says a CAPTCHA may appear for JP and keeps the JP form usable", async ({ page }) => {
    await signIn(page)
    const calls = await mockApi(page)
    await page.goto("/upload-data?tab=inherit")
    const notice = page.getByTestId("inherit-jp-captcha-notice")
    const submit = page.locator('button[form="upload-data-inherit-form"]')
    await expect(notice).toContainText(/可能出现验证码|CAPTCHA/)
    await expect(page.locator("#inherit-id")).toBeEnabled()
    await expect(page.locator("#inherit-password")).toBeEnabled()
    await expect(page.locator("#inherit-text")).toBeEnabled()
    await expect(submit).toBeEnabled()

    await selectGlobalServer(page)
    await expect(notice).toHaveCount(0)
    await expect(page.locator("#inherit-id")).toBeEnabled()
    await expect(submit).toBeEnabled()
    expect(calls.some((call) => call.path === "/api/inherit/jobs")).toBe(false)
  })

  test("shows automatic CAPTCHA attempts as the live job step", async ({ page }) => {
    const snapshot = () => {
      const value = job("solving_captcha", { bootstrap: "done" }, { server: "jp", current_step: "preview_captcha" })
      return { ...value, steps: [
        ...value.steps.slice(0, 1),
        {
          name: "preview_captcha", status: "running", started_at: new Date().toISOString(),
          substeps: [
            { name: "auto_1", status: "failed", at: new Date().toISOString() },
            { name: "auto_2", status: "running", at: new Date().toISOString() },
          ],
        },
        ...value.steps.slice(1),
      ] }
    }
    await signIn(page, { activeJob: true })
    await mockApi(page, { snapshot })
    await page.routeWebSocket(/\/api\/inherit\/jobs\/.+\/ws/, (ws) => {
      ws.send(JSON.stringify({ type: "snapshot", job: snapshot() }))
    })
    await page.goto("/upload-data?tab=inherit")

    await expect(page.getByTestId("inherit-job-status")).toHaveAttribute("data-status", "solving_captcha")
    await expect(page.getByTestId("inherit-job-status")).toContainText("正在自动验证")
    const step = page.locator('[data-testid="inherit-job-steps"] [data-step="preview_captcha"]')
    await expect(step).toHaveAttribute("data-status", "running")
    await expect(step).toContainText("验证账号查询请求")
    await expect(step.locator('[data-substep="auto_1"]')).toContainText("自动验证（第 1 次）")
    await expect(step.locator('[data-substep="auto_1"]')).toHaveAttribute("data-status", "failed")
    await expect(step.locator('[data-substep="auto_2"]')).toHaveAttribute("data-status", "running")
    await expect(page.getByTestId("inherit-job-phases").locator('[data-phase="read"]')).toHaveAttribute("data-status", "running")
    await expect(page.getByTestId("inherit-captcha-dialog")).toHaveCount(0)
  })

  test("streams the CAPTCHA while the job waits for it and goes on once it is solved", async ({ page }) => {
    const waiting = () => job("awaiting_captcha", { bootstrap: "done", preview: "running" }, { server: "jp" })
    const confirmed = () => ({ ...AWAITING(), server: "jp" })
    let current = waiting
    await signIn(page, { activeJob: true })
    await mockApi(page, { snapshot: () => current() })
    let jobSocket: WebSocketRoute | null = null
    await page.routeWebSocket(/\/api\/inherit\/jobs\/.+\/ws/, (ws) => {
      jobSocket = ws
      ws.send(JSON.stringify({ type: "snapshot", job: current() }))
    })
    const clicks: { type: string; x: number; y: number }[] = []
    let sessions = 0
    await page.routeWebSocket(/\/api\/inherit\/captcha\/ws/, (ws) => {
      sessions++
      // The first session finds someone else solving; the page asks again by itself.
      if (sessions === 1) {
        ws.send(JSON.stringify({ type: "busy", status: "another solve is in progress" }))
        return
      }
      ws.send(JSON.stringify({ type: "frame", data: FRAME_JPEG, width: 400, height: 534 }))
      ws.onMessage((message) => {
        clicks.push(JSON.parse(String(message)))
        ws.send(JSON.stringify({ type: "solved", status: "ok" }))
      })
    })
    await page.goto("/upload-data?tab=inherit")

    const dialog = page.getByTestId("inherit-captcha-dialog")
    await expect(dialog).toBeVisible()
    await expect(page.getByTestId("inherit-job-status")).toHaveAttribute("data-status", "awaiting_captcha")
    await expect(dialog).toHaveAttribute("data-status", "busy")
    await expect(dialog).toHaveAttribute("data-status", "solving", { timeout: 10_000 })
    const canvas = page.getByTestId("inherit-captcha-canvas")
    await expect(canvas).toHaveAttribute("data-frame-width", "400")
    await expect(canvas).toHaveAttribute("data-frame-height", "534")

    // A click lands at the same spot of the 400 x 534 frame, whatever size it is drawn at.
    const box = (await canvas.boundingBox())!
    await canvas.click({ position: { x: box.width / 2, y: box.height / 4 } })
    await expect(dialog).toHaveAttribute("data-status", "solved")
    expect(clicks).toHaveLength(1)
    expect(clicks[0].type).toBe("click")
    expect(Math.abs(clicks[0].x - 200)).toBeLessThanOrEqual(2)
    expect(Math.abs(clicks[0].y - 133.5)).toBeLessThanOrEqual(2)

    // The backend took the token: the job goes on and the dialog leaves with it.
    current = confirmed
    jobSocket!.send(JSON.stringify({ type: "snapshot", job: current() }))
    await expect(dialog).toHaveCount(0)
    await expect(page.getByTestId("inherit-confirm")).toBeVisible()
  })

  test("leads to the sign-in page when the session ends during a CAPTCHA", async ({ page }) => {
    const waiting = () => job("awaiting_captcha", { bootstrap: "done", preview: "running" }, { server: "jp" })
    let sessionEnded = false
    const sockets: WebSocketRoute[] = []
    await signIn(page, { activeJob: true })
    await mockApi(page, {
      snapshot: waiting,
      extra: (route) => sessionEnded ? route.fulfill(envelope(null, 401, "unauthorized")) : undefined,
    })
    for (const path of [/\/api\/inherit\/jobs\/.+\/ws/, /\/api\/inherit\/captcha\/ws/]) {
      await page.routeWebSocket(path, (ws) => {
        sockets.push(ws)
        ws.send(JSON.stringify(path.source.includes("captcha")
          ? { type: "frame", data: FRAME_JPEG, width: 400, height: 534 }
          : { type: "snapshot", job: waiting() }))
      })
    }
    await page.goto("/upload-data?tab=inherit")
    await expect(page.getByTestId("inherit-captcha-dialog")).toHaveAttribute("data-status", "solving")

    // The backend closes both sockets without a message.
    sessionEnded = true
    await visitSignedOut(page)
    for (const ws of sockets) await ws.close()
    // The sign-in page goes on to Kratos at once, and nothing answers there.
    await expect(page).toHaveURL(/\/(?:user|self-service)\/login/)
    await expect(page.getByTestId("inherit-captcha-dialog")).toHaveCount(0)
  })

  test("asks to verify again on the same job when a CAPTCHA result is lost", async ({ page }) => {
    const waiting = () => job("awaiting_captcha", { bootstrap: "done", preview: "running" }, { server: "jp" })
    await page.clock.install()
    await signIn(page, { activeJob: true })
    const calls = await mockApi(page, { snapshot: waiting })
    await page.routeWebSocket(/\/api\/inherit\/jobs\/.+\/ws/, (ws) => {
      ws.send(JSON.stringify({ type: "snapshot", job: waiting() }))
    })
    let sessions = 0
    await page.routeWebSocket(/\/api\/inherit\/captcha\/ws/, (ws) => {
      const session = ++sessions
      ws.send(JSON.stringify({ type: "frame", data: FRAME_JPEG, width: 400, height: 534 }))
      ws.onMessage(() => {
        if (session === 1) {
          void ws.close({ code: 1011 })
        } else {
          ws.send(JSON.stringify({ type: "solved", status: "ok" }))
        }
      })
    })
    await page.goto("/upload-data?tab=inherit")

    const dialog = page.getByTestId("inherit-captcha-dialog")
    const canvas = page.getByTestId("inherit-captcha-canvas")
    const retry = page.getByTestId("inherit-captcha-retry")
    const state = page.getByTestId("inherit-captcha-state")
    await expect(dialog).toHaveAttribute("data-status", "solving")
    await canvas.click()
    await expect(state).toContainText(/验证结果未能确认|Verification could not be confirmed/)
    await expect(retry).toHaveText(/重新验证|Verify again/)
    await retry.click()
    await expect(dialog).toHaveAttribute("data-status", "solving")
    await canvas.click()
    await expect(dialog).toHaveAttribute("data-status", "solved")
    // A confirmation without job progress must eventually offer a retry.
    await page.clock.fastForward(8_001)
    await expect(state).toContainText(/验证结果未能确认|Verification could not be confirmed/)
    expect(sessions).toBe(2)
    await retry.click()
    await expect(dialog).toHaveAttribute("data-status", "solving")
    await expect(page.getByTestId("inherit-job-status")).toHaveAttribute("data-status", "awaiting_captcha")
    expect(calls.filter(({ path, method }) => path === "/api/inherit/jobs" && method === "POST")).toHaveLength(0)
  })

  test("lets the owner put the CAPTCHA off, come back to it, or cancel the job", async ({ page }) => {
    const waiting = () => job("awaiting_captcha", {
      bootstrap: "done", preview: "done", awaiting_confirm: "done", execute: "running",
    }, { server: "jp", preview: PREVIEW })
    const cancelled = () => job("cancelled", { bootstrap: "done", preview: "done", awaiting_confirm: "done", execute: "skipped" }, {
      server: "jp", preview: PREVIEW, error: { code: "cancelled", message: "已取消" }, finished_at: new Date().toISOString(),
    })
    await signIn(page, { activeJob: true })
    await mockApi(page, { snapshot: waiting })
    const commands: string[] = []
    await page.routeWebSocket(/\/api\/inherit\/jobs\/.+\/ws/, (ws: WebSocketRoute) => {
      ws.send(JSON.stringify({ type: "snapshot", job: waiting() }))
      ws.onMessage((raw) => {
        const frame = JSON.parse(String(raw)) as Record<string, unknown>
        commands.push(String(frame.type))
        if (frame.type === "cancel") ws.send(JSON.stringify({ type: "ack", action: "cancel", job: cancelled() }))
      })
    })
    let sessions = 0
    await page.routeWebSocket(/\/api\/inherit\/captcha\/ws/, (ws) => {
      sessions++
      ws.send(JSON.stringify(sessions === 1
        ? { type: "error", status: "idle_timeout" }
        : { type: "frame", data: FRAME_JPEG, width: 400, height: 534 }))
    })
    await page.goto("/upload-data?tab=inherit")

    const dialog = page.getByTestId("inherit-captcha-dialog")
    await expect(dialog).toHaveAttribute("data-status", "error")
    await page.getByTestId("inherit-captcha-retry").click()
    await expect(dialog).toHaveAttribute("data-status", "solving")

    // Put off: the job keeps waiting and says how to come back.
    await page.getByRole("dialog").getByRole("button", { name: /稍后再验证|Verify later/ }).click()
    await expect(dialog).toHaveCount(0)
    await expect(page.getByTestId("inherit-captcha-pending")).toBeVisible()
    await page.getByTestId("inherit-captcha-open").click()
    await expect(dialog).toHaveAttribute("data-status", "solving")
    await page.getByRole("dialog").getByRole("button", { name: /稍后再验证|Verify later/ }).click()

    // Confirmed already, but the executing call was not sent: still cancellable.
    await page.getByTestId("inherit-job").getByRole("button", { name: /取消|Cancel/ }).click()
    await expect(page.getByTestId("inherit-job-status")).toHaveAttribute("data-status", "cancelled")
    await expect(page.getByTestId("inherit-captcha-pending")).toHaveCount(0)
    expect(commands).toContain("cancel")
  })

  for (const { name, text } of [
    { name: "JP", text: "引き継ぎID：AbCdEFGH12345678\nパスワード：aBcD1234" },
    { name: "EN", text: "Transfer ID: AbCdEFGH12345678\nPassword: aBcD1234" },
  ]) {
    test(`reads ${name} pasted information with both manual fields empty`, async ({ page }) => {
      await signIn(page)
      const calls = await mockApi(page, {
        extra: (route, url, method) => {
          if (url.pathname === "/api/inherit/jobs" && method === "POST") {
            return route.fulfill(envelope({ job_id: JOB_ID, job: AWAITING() }, 202))
          }
        },
      })
      await page.routeWebSocket(/\/api\/inherit\/jobs\/.+\/ws/, (ws) => {
        ws.send(JSON.stringify({ type: "snapshot", job: AWAITING() }))
      })
      await page.goto("/upload-data?tab=inherit")
      await selectGlobalServer(page)
      const information = page.locator("#inherit-text")
      await expect(information).toHaveAttribute("placeholder", /粘贴|Paste/)
      await expect(information).toHaveAttribute("rows", "4")
      await information.fill(text)
      await expect(page.locator("#inherit-id")).toHaveValue("")
      await expect(page.locator("#inherit-password")).toHaveValue("")
      // Editing the text alone must not create a job.
      expect(calls.some((call) => call.path === "/api/inherit/jobs")).toBe(false)
      await page.locator('button[form="upload-data-inherit-form"]').click()
      await expect(page.getByTestId("inherit-confirm")).toBeVisible()
      expect(calls.find((call) => call.path === "/api/inherit/jobs")?.body).toEqual({
        server: "en",
        upload_type: "suite",
        inherit_id: "AbCdEFGH12345678",
        inherit_password: "aBcD1234",
        new_password_mode: "reuse",
      })
      const storage = await page.evaluate(() => JSON.stringify([localStorage, sessionStorage]))
      expect(storage).not.toContain("AbCdEFGH12345678")
      expect(storage).not.toContain("aBcD1234")
    })
  }

  test("does not fall back to manual credentials when pasted text is invalid", async ({ page }) => {
    await signIn(page)
    const calls = await mockApi(page, {
      extra: (route, url, method) => {
        if (url.pathname === "/api/inherit/jobs" && method === "POST") {
          return route.fulfill(envelope({ job_id: JOB_ID, job: AWAITING() }, 202))
        }
      },
    })
    await page.routeWebSocket(/\/api\/inherit\/jobs\/.+\/ws/, (ws) => {
      ws.send(JSON.stringify({ type: "snapshot", job: AWAITING() }))
    })
    await page.goto("/upload-data?tab=inherit")
    await selectGlobalServer(page)
    await fillForm(page, "manualPass123")
    await page.locator("#inherit-text").fill("Transfer ID: AbCdEFGH12345678")
    await page.locator('button[form="upload-data-inherit-form"]').click()
    await expect(page.locator("#inherit-text-error")).toBeVisible()
    await expect(page.locator("#inherit-text")).toBeFocused()
    expect(calls.some((call) => call.path === "/api/inherit/jobs")).toBe(false)
    await expect(page.locator("#inherit-id")).toHaveValue("ABCDEFGH12345678")
    await expect(page.locator("#inherit-password")).toHaveValue("manualPass123")
    // Clearing the alternative input restores the existing manual flow.
    await page.locator("#inherit-text").fill("")
    await page.locator('button[form="upload-data-inherit-form"]').click()
    await expect(page.getByTestId("inherit-confirm")).toBeVisible()
    expect(calls.find((call) => call.path === "/api/inherit/jobs")?.body).toMatchObject({
      inherit_id: "ABCDEFGH12345678",
      inherit_password: "manualPass123",
    })
  })

  for (const mode of ["reuse", "random"] as const) {
    test(`validates pasted passwords in ${mode} mode before creating a job`, async ({ page }) => {
      await page.setViewportSize({ width: mode === "reuse" ? 1280 : 390, height: 844 })
      await signIn(page)
      const calls = await mockApi(page, {
        extra: (route, url, method) => {
          if (url.pathname === "/api/inherit/jobs" && method === "POST") {
            return route.fulfill(envelope({ job_id: JOB_ID, job: AWAITING() }, 202))
          }
        },
      })
      await page.routeWebSocket(/\/api\/inherit\/jobs\/.+\/ws/, (ws) => {
        ws.send(JSON.stringify({ type: "snapshot", job: AWAITING() }))
      })
      await page.goto("/upload-data?tab=inherit")
      await selectGlobalServer(page)
      // The paste must take priority over these valid but different credentials.
      await fillForm(page, "manualPass123")
      await page.locator(`input[name="inherit-new-password-mode"][value="${mode}"]`).check()
      for (const password of ["short", "12345678901234567", "abcd!123", "ｐａｓｓ１２３４"]) {
        await page.locator("#inherit-text").fill(`Transfer ID: AbCdEFGH12345678\nPassword: ${password}`)
        await page.locator('button[form="upload-data-inherit-form"]').click()
        await expect(page.locator("#inherit-text-error")).toBeVisible()
        await expect(page.locator("#inherit-text")).toBeFocused()
        await expect(page.getByTestId("inherit-job")).toHaveCount(0)
        expect(calls.some((call) => call.path === "/api/inherit/jobs")).toBe(false)
      }
      // A password equal to its label is valid, both inline and on the next line.
      const separator = mode === "reuse" ? ":\n" : ": "
      await page.locator("#inherit-text").fill(`Transfer ID: AbCdEFGH12345678\nPassword${separator}password`)
      await expect(page.locator("#inherit-text-error")).toHaveCount(0)
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
      await page.locator('button[form="upload-data-inherit-form"]').click()
      await expect(page.getByTestId("inherit-confirm")).toBeVisible()
      expect(calls.find((call) => call.path === "/api/inherit/jobs")?.body).toMatchObject({
        inherit_id: "AbCdEFGH12345678",
        inherit_password: "password",
        new_password_mode: mode,
      })
    })
  }

  test("shows backend credential errors on the pasted information field", async ({ page }) => {
    await signIn(page)
    const calls = await mockApi(page, {
      extra: (route, url, method) => {
        if (url.pathname === "/api/inherit/jobs" && method === "POST") {
          return route.fulfill(problem(400, "inherit_password_invalid"))
        }
      },
    })
    await page.goto("/upload-data?tab=inherit")
    await selectGlobalServer(page)
    await page.locator("#inherit-text").fill("Transfer ID: AbCdEFGH12345678\nPassword: testPass123")
    await page.locator('button[form="upload-data-inherit-form"]').click()
    await expect(page.locator("#inherit-text-error")).toBeVisible()
    await expect(page.locator("#inherit-text")).toBeFocused()
    await expect(page.locator("#inherit-password-error")).toHaveCount(0)
    expect(calls.some((call) => call.path === "/api/inherit/jobs")).toBe(true)
  })

  test("asks to sign in first", async ({ page }) => {
    await page.route("**/*", (route) => new URL(route.request().url()).host === "127.0.0.1:4173" ? route.continue() : route.abort())
    await visitSignedOut(page)
    await page.goto("/upload-data?tab=inherit")
    await expect(page.getByTestId("inherit-jp-captcha-notice")).toBeVisible()
    await expect(page.getByTestId("inherit-login-required")).toBeVisible()
    await expect(page.locator("#inherit-id")).toHaveCount(0)
  })

  test("drops the old remembered code and validates the password in both modes", async ({ page }) => {
    await signIn(page, { legacyInherit: true })
    const calls = await mockApi(page, {
      extra: (route, url, method) => {
        if (url.pathname === "/api/inherit/jobs" && method === "POST") {
          return route.fulfill({ ...envelope({ job_id: JOB_ID, job: job("running", { bootstrap: "running" }) }, 202, "job created") })
        }
      },
    })
    await page.routeWebSocket(/\/api\/inherit\/jobs\/.+\/ws/, (ws) => {
      ws.send(JSON.stringify({ type: "snapshot", job: job("running", { bootstrap: "running" }) }))
    })
    // Any page clears it, not only the one that used to store it.
    await page.goto("/about")
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible()
    expect(await page.evaluate(() => localStorage.getItem("haruki_inherit"))).toBeNull()

    await page.goto("/upload-data?tab=inherit")
    await selectGlobalServer(page)
    await expect(page.locator("#inherit-id")).toBeVisible()

    // One prominent notice; the rest are short notes or under "learn more".
    await expect(page.getByTestId("inherit-form-warning")).toBeVisible()
    await expect(page.getByTestId("inherit-platform-link-tip")).toContainText(/Game Center/)
    await expect(page.getByTestId("inherit-platform-link-tip")).toContainText(/Google Play/)
    await expect(page.getByTestId("inherit-mysekai-qq-note")).toBeVisible()
    const learnMore = page.getByTestId("inherit-learn-more")
    await expect(learnMore.getByText(/风险说明|^Risk$/)).toBeHidden()
    await learnMore.getByRole("button").click()
    await expect(learnMore.getByText(/风险说明|^Risk$/)).toBeVisible()

    // The old credential storage option is gone.
    await expect(page.getByText(/记住引继信息|remember transfer info/i)).toHaveCount(0)
    await expect(page.locator("#inherit-id")).toBeEnabled()

    // Both modes require a valid current transfer password.
    await fillForm(page, "short")
    await expect(page.getByTestId("inherit-reuse-blocked")).toBeVisible()
    await page.getByRole("radio", { name: /沿用本次密码|Keep this password/ }).check()
    await page.locator('button[form="upload-data-inherit-form"]').click()
    await expect(page.locator("#inherit-password-error")).toBeVisible()
    expect(calls.some((call) => call.path === "/api/inherit/jobs")).toBe(false)

    await page.locator("#inherit-password").fill("abcd!123")
    await page.locator('button[form="upload-data-inherit-form"]').click()
    await expect(page.locator("#inherit-password-error")).toHaveText(/^(引继密码需为 8–16 个半角字母或数字，且不含空格|The transfer password must be 8–16 half-width letters or digits without spaces)$/)
    expect(calls.some((call) => call.path === "/api/inherit/jobs")).toBe(false)

    await page.getByRole("radio", { name: /随机生成|Generate a random one/ }).check()
    for (const password of ["88", "1234567", "12345678901234567", "abcd!123", "abcd_123", "with space", "全角パスワード1234"]) {
      await page.locator("#inherit-password").fill(password)
      await expect(page.locator('button[form="upload-data-inherit-form"]')).toBeEnabled()
      await page.locator('button[form="upload-data-inherit-form"]').click()
      await expect(page.locator("#inherit-password-error")).toBeVisible()
      await expect(page.locator("#inherit-password")).toBeFocused()
      await expect(page.getByTestId("inherit-job")).toHaveCount(0)
      expect(calls.some((call) => call.path === "/api/inherit/jobs")).toBe(false)
    }
    await page.locator("#inherit-password").fill("abcd1234")
    await page.locator('button[form="upload-data-inherit-form"]').click()
    await expect(page.getByTestId("inherit-job")).toBeVisible()
    const create = calls.find((call) => call.path === "/api/inherit/jobs")
    expect(create?.body).toEqual({
      server: "en",
      upload_type: "suite",
      inherit_id: "ABCDEFGH12345678",
      inherit_password: "abcd1234",
      new_password_mode: "random",
    })
    // Only the job id is remembered, never the code.
    const stored = await page.evaluate(() => localStorage.getItem("haruki_inherit_job"))
    expect(stored).toContain(JOB_ID)
    expect(stored).not.toContain("ABCDEFGH12345678")
    expect(stored).not.toContain("abcd1234")
  })

  test("follows the job over the socket, confirms, and keeps the new code after a later failure", async ({ page }) => {
    await signIn(page, { activeJob: true })
    await mockApi(page, {
      vault: { initialized: true, entries: [] },
    })
    const confirmFrames: unknown[] = []
    await page.routeWebSocket(/\/api\/inherit\/jobs\/.+\/ws/, (ws: WebSocketRoute) => {
      ws.send(JSON.stringify({ type: "snapshot", job: AWAITING() }))
      ws.onMessage((raw) => {
        const frame = JSON.parse(String(raw)) as Record<string, unknown>
        if (frame.type !== "confirm") return
        confirmFrames.push(frame)
        if (!frame.previous_password) {
          ws.send(JSON.stringify({ type: "error", action: "confirm", code: "vault_password_changed", message: "改过密码" }))
          return
        }
        ws.send(JSON.stringify({ type: "ack", action: "confirm", job: job("running", { bootstrap: "done", preview: "done", awaiting_confirm: "done" }, { preview: PREVIEW }) }))
        ws.send(JSON.stringify({ type: "event", event: { step: "issue_new_code", status: "done", at: new Date().toISOString() }, job: AFTER_CODE() }))
        setTimeout(() => {
          ws.send(JSON.stringify({ type: "event", event: { step: "fetch_suite", status: "failed", error_code: "fetch_failed", at: new Date().toISOString() }, job: FAILED_AFTER_CODE() }))
          void ws.close({ code: 1000 })
        }, 300)
      })
    })

    // A followed job opens the inherit tab by itself.
    await page.goto("/upload-data")
    const panel = page.getByTestId("inherit-job")
    await expect(panel).toBeVisible()
    await expect(page.getByTestId("inherit-confirm")).toBeVisible()
    await expect(page.getByTestId("inherit-preview-nickname")).toHaveText("Miku")
    await expect(page.getByText("16*************363")).toBeVisible()
    await expect(page.getByTestId("inherit-restriction")).toContainText(/2/)
    await expect(page.getByTestId("inherit-job-connection")).toHaveAttribute("data-state", "live")
    await expect(page.locator('[data-step="bootstrap"] [data-substep="cookies"]')).toHaveAttribute("data-status", "done")

    // It is the website sign-in password, said so next to the field, with a way out when it is forgotten…
    const unlockFields = page.getByTestId("inherit-confirm").getByTestId("inherit-unlock")
    await expect(unlockFields).toHaveAttribute("data-kind", "password")
    await expect(page.getByText(/^(Haruki 工具箱登录密码|Haruki Toolbox sign-in password)$/)).toBeVisible()
    await expect(unlockFields).toContainText(/不是游戏的引继密码|Not the game's transfer password/)
    const forgot = unlockFields.getByTestId("inherit-unlock-forgot-password")
    await expect(forgot).toHaveAttribute("href", /\/user\/identity-settings\/password$/)
    await expect(forgot).toHaveAttribute("target", "_blank")
    await expect(unlockFields).toContainText(/只能重置保险库|resetting the vault/)

    // …and it is required…
    await page.getByRole("button", { name: /确认并执行引继|Confirm and transfer/ }).click()
    await expect(page.locator("#inherit-confirm-secret-error")).toBeVisible()

    // …and a changed password asks for the previous one once.
    await page.locator("#inherit-confirm-secret").fill("new-password")
    await page.getByRole("button", { name: /确认并执行引继|Confirm and transfer/ }).click()
    await expect(page.locator("#inherit-confirm-previous")).toBeVisible()
    await page.locator("#inherit-confirm-previous").fill("old-password")
    await page.getByRole("button", { name: /确认并执行引继|Confirm and transfer/ }).click()

    const code = page.getByTestId("inherit-new-code")
    await expect(code).toBeVisible()
    await expect(page.getByTestId("inherit-job-code-id")).toHaveText(NEW_CODE.inherit_id)
    await expect(page.getByTestId("inherit-job-code-password")).toHaveText(NEW_CODE.password)
    // What to do next, including linking a platform login so a code is never the only way back.
    await expect(code.getByTestId("inherit-next-platform-link")).toContainText(/Game Center/)
    expect(confirmFrames).toEqual([
      { type: "confirm", password: "new-password" },
      { type: "confirm", password: "new-password", previous_password: "old-password" },
    ])

    // The fetch fails afterwards: the code stays, with the failure next to it.
    await expect(panel).toHaveAttribute("data-job-status", "failed")
    await expect(page.getByTestId("inherit-job-error")).toHaveAttribute("data-code", "fetch_failed")
    // A failed fetch after the code was issued is a warning, not a danger.
    await expect(page.getByTestId("inherit-job-error")).toHaveAttribute("data-tone", "warning")
    await expect(page.getByTestId("inherit-code-validity")).toHaveAttribute("data-validity", "used")
    await expect(page.getByTestId("inherit-job-code-id")).toHaveText(NEW_CODE.inherit_id)
    await expect(page.locator('[data-step="fetch_suite"]')).toHaveAttribute("data-status", "failed")

    // Leaving needs the acknowledgement first.
    const startNew = page.getByRole("button", { name: /开始新的上传|Start a new upload/ })
    await expect(startNew).toHaveAttribute("aria-disabled", "true")
    await page.getByRole("button", { name: /我已记下|I have written it down/ }).click()
    await expect(startNew).not.toHaveAttribute("aria-disabled", "true")
    await startNew.click()
    await expect(page.locator("#inherit-id")).toBeVisible()
    expect(await page.evaluate(() => localStorage.getItem("haruki_inherit_job"))).toBeNull()
  })

  test("keeps a new code the vault could not store on screen when a new version comes out", async ({ page }) => {
    const unstored = () => job("succeeded", { issue_new_code: "done", vault_store_code: "failed", done: "done" }, {
      preview: PREVIEW,
      new_code: NEW_CODE,
      warnings: [{ code: "vault_store_failed", message: "保存失败" }],
      finished_at: new Date().toISOString(),
    })
    await page.clock.install()
    await signIn(page, { activeJob: true })
    await mockApi(page, { snapshot: unstored })
    let deployed: BuildInfoPayload | null = null
    await mockBuildInfo(page, () => deployed)
    const documents = countDocumentLoads(page)
    await page.goto("/upload-data")
    const code = page.getByTestId("inherit-job-code-id")
    await expect(code).toHaveText(NEW_CODE.inherit_id)

    deployed = NEWER_BUILD
    await hideForLong(page)
    await expect(page.getByText(UPDATE_PROMPT)).toBeVisible()
    await expect(code).toHaveText(NEW_CODE.inherit_id)
    expect(documents.loads).toBe(1)

    // Written down: the page may go.
    await page.getByRole("button", { name: /我已记下|I have written it down/ }).click()
    expect(await isUpdateHeld(page)).toBe(false)
  })

  for (const scenario of [
    { name: "at the confirm step", snapshot: AWAITING, visible: "inherit-confirm" },
    { name: "with its new code", snapshot: AFTER_CODE, visible: "inherit-new-code" },
  ] as const) {
    test(`resumes the running job named by job_already_running ${scenario.name}`, async ({ page }) => {
      await signIn(page)
      const calls = await mockApi(page, {
        snapshot: scenario.snapshot,
        extra: (route, url, method) => {
          if (url.pathname === "/api/inherit/jobs" && method === "POST") {
            return route.fulfill(envelope({ code: "job_already_running", job_id: JOB_ID }, 409, "你已有一个进行中的引继任务"))
          }
        },
      })
      await page.routeWebSocket(/\/api\/inherit\/jobs\/.+\/ws/, (ws) => {
        ws.send(JSON.stringify({ type: "snapshot", job: scenario.snapshot() }))
      })

      await page.goto("/upload-data?tab=inherit")
      await selectGlobalServer(page)
      await fillForm(page, "Passw0rd12")
      await page.locator('button[form="upload-data-inherit-form"]').click()

      await expect(page.getByTestId("inherit-job")).toBeVisible()
      await expect(page.getByTestId(scenario.visible)).toBeVisible()
      await expect(page.getByText(/你有一个正在进行的引继，已为你恢复|You already have a transfer in progress; it has been resumed/)).toBeVisible()
      await expect(page.getByTestId("inherit-job-connection")).toHaveAttribute("data-state", "live")
      expect(calls.some((call) => call.method === "GET" && call.path === `/api/inherit/jobs/${JOB_ID}`)).toBe(true)
      // The resumed job is remembered like a created one: its id only.
      const stored = await page.evaluate(() => localStorage.getItem("haruki_inherit_job"))
      expect(stored).toContain(JOB_ID)
      expect(stored).not.toContain("ABCDEFGH12345678")
      expect(stored).not.toContain("Passw0rd12")
    })
  }

  test("keeps the refusal when an older backend does not name the running job", async ({ page }) => {
    await signIn(page)
    const calls = await mockApi(page, {
      extra: (route, url, method) => {
        if (url.pathname === "/api/inherit/jobs" && method === "POST") {
          return route.fulfill(problem(409, "job_already_running", "你已有一个进行中的引继任务"))
        }
      },
    })

    await page.goto("/upload-data?tab=inherit")
    await selectGlobalServer(page)
    await fillForm(page, "Passw0rd12")
    await page.locator('button[form="upload-data-inherit-form"]').click()

    await expect(page.getByText(/请先完成或取消它|finish or cancel it/i)).toBeVisible()
    await expect(page.getByTestId("inherit-job")).toHaveCount(0)
    await expect(page.locator("#inherit-id")).toHaveValue("ABCDEFGH12345678")
    expect(calls.some((call) => call.path.startsWith(`/api/inherit/jobs/${JOB_ID}`))).toBe(false)
    expect(await page.evaluate(() => localStorage.getItem("haruki_inherit_job"))).toBeNull()
  })

  test("cancels over HTTP when the socket is unavailable", async ({ page }) => {
    await signIn(page, { activeJob: true })
    let cancelled = false
    const calls = await mockApi(page, {
      snapshot: () => (cancelled
        ? job("cancelled", { bootstrap: "done", preview: "done", awaiting_confirm: "failed" }, { preview: PREVIEW, error: { code: "cancelled", message: "已取消" } })
        : AWAITING()),
      extra: (route, url, method) => {
        if (url.pathname === `/api/inherit/jobs/${JOB_ID}/cancel` && method === "POST") {
          cancelled = true
          return route.fulfill(envelope(job("cancelled", { bootstrap: "done", preview: "done", awaiting_confirm: "failed" }, {
            preview: PREVIEW,
            code_state: "unused",
            error: { code: "cancelled", message: "已取消" },
          })))
        }
      },
    })
    // The socket refuses every connection: the page polls instead.
    await page.routeWebSocket(/\/api\/inherit\/jobs\/.+\/ws/, (ws) => ws.close({ code: 1011 }))

    await page.goto("/upload-data?tab=inherit")
    await expect(page.getByTestId("inherit-confirm")).toBeVisible()
    await page.getByRole("button", { name: /取消，不执行引继|Cancel, do not transfer/ }).click()
    await expect(page.getByTestId("inherit-job")).toHaveAttribute("data-job-status", "cancelled")
    await expect(page.getByTestId("inherit-code-validity")).toHaveAttribute("data-validity", "valid")
    expect(calls.some((call) => call.path.endsWith("/cancel") && call.method === "POST")).toBe(true)
  })

  test("says what the backend knows about the entered code, not what the steps look like", async ({ page }) => {
    await signIn(page, { activeJob: true })
    // Refused right before the executing call: the step ran, the code did not.
    const ran = { bootstrap: "done", preview: "done", awaiting_confirm: "done", execute: "failed" } as const
    let snapshot = job("failed", ran, { code_state: "unused", error: { code: "store_unavailable", message: "后端文案" } })
    await mockApi(page, { snapshot: () => snapshot })
    await page.routeWebSocket(/\/api\/inherit\/jobs\/.+\/ws/, (ws) => ws.close({ code: 1011 }))

    await page.goto("/upload-data?tab=inherit")
    const error = page.getByTestId("inherit-job-error")
    const validity = page.getByTestId("inherit-code-validity")
    await expect(error).toContainText(/没有执行引继|nothing was transferred/)
    await expect(error).not.toContainText("后端文案")
    await expect(validity).toHaveAttribute("data-validity", "valid")

    snapshot = job("failed", ran, { code_state: "used", error: { code: "credential_lost", message: "后端文案" } })
    await page.reload()
    await expect(error).toContainText(/马上联系工具箱管理员|Contact the Toolbox admins now/)
    await expect(error).toHaveAttribute("data-tone", "danger")
    await expect(validity).toHaveAttribute("data-validity", "used")

    // A record that does not say: the page says nothing either.
    snapshot = job("failed", ran, { error: { code: "game_error", message: "后端文案" } })
    await page.reload()
    await expect(error).toHaveAttribute("data-code", "game_error")
    await expect(validity).toHaveCount(0)
  })

  test("says why a step failed in the page's language, and keeps a reason it does not know", async ({ page }) => {
    await signIn(page, { activeJob: true })
    const at = new Date().toISOString()
    const snapshot = FAILED_AFTER_CODE()
    const failed = {
      ...snapshot,
      steps: snapshot.steps.map((step) => step.name === "fetch_suite"
        ? {
            ...step,
            substeps: [
              { name: "version_refresh", status: "done", note: "login data=6.0.0 asset=6.0.1", at },
              { name: "suite", status: "failed", note: "network error", at },
              { name: "suite_followup", status: "warning", note: "status 503", at },
              { name: "home_refresh", status: "failed", note: "brand new reason", at },
            ],
          }
        : step),
    }
    await mockApi(page, { snapshot: () => failed })
    await page.goto("/upload-data")
    const step = page.locator('[data-step="fetch_suite"]')
    await expect(step.locator('[data-substep="suite"]')).toContainText("工具箱连接游戏服务器失败或超时")
    await expect(step.locator('[data-substep="suite_followup"]')).toContainText("游戏服务器返回了错误（503）")
    await expect(step.locator('[data-substep="home_refresh"]')).toContainText("其他错误（brand new reason）")
    await expect(step.locator('[data-substep="version_refresh"]')).toContainText("login data=6.0.0 asset=6.0.1")
    await expect(step).not.toContainText("network error")
    // Whether the entered code still works stays the job record's own line.
    await expect(page.getByTestId("inherit-code-validity")).toHaveAttribute("data-validity", "used")
  })

  test("leads an account without a MySekai photo to the photo mission", async ({ page }) => {
    await signIn(page, { activeJob: true })
    const ran = {
      bootstrap: "done", preview: "done", awaiting_confirm: "done", execute: "done", vault_store_credential: "done",
      login: "done", fetch_suite: "done", fetch_mysekai: "done", upload: "failed",
    } as const
    const refused = { upload_type: "mysekai", code_state: "used", vault_entry_id: "entry-1", error: { code: "mysekai_photo_missing", message: "后端文案" } }
    let snapshot = job("failed", { ...ran, issue_new_code: "done", vault_store_code: "done" }, { ...refused, new_code: NEW_CODE })
    await mockApi(page, { snapshot: () => snapshot })
    await page.routeWebSocket(/\/api\/inherit\/jobs\/.+\/ws/, (ws) => ws.close({ code: 1000 }))

    await page.goto("/upload-data?tab=inherit")
    const guide = page.getByTestId("inherit-photo-guide")
    await expect(guide).toContainText(/没有完成拍照任务|photo mission in your MySekai beginner missions is not finished/)
    await expect(guide).toContainText(/下方的新引继码|the new code below/)
    await expect(guide).not.toContainText("后端文案")
    await expect(guide.getByRole("button")).toHaveCount(0)
    // One notice, above the code it tells the owner to use.
    await expect(page.getByTestId("inherit-job-error")).toHaveCount(0)
    const code = page.getByTestId("inherit-new-code")
    await expect(code).toBeVisible()
    expect((await guide.boundingBox())!.y).toBeLessThan((await code.boundingBox())!.y)

    snapshot = job("failed", { ...ran, issue_new_code: "failed", vault_store_code: "skipped" }, {
      ...refused, warnings: [{ code: "issue_code_failed", message: "未能签发新引继码" }],
    })
    await page.reload()
    await expect(guide).toContainText(/保险库获取新引继码|new code from the vault/)
    await expect(guide.getByRole("button")).toBeVisible()
  })

  test("brings the photo guide into view when the refusal arrives while the new code is being read", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 700 })
    await signIn(page, { activeJob: true })
    await mockApi(page, { snapshot: AFTER_CODE })
    let refuse = () => {}
    await page.routeWebSocket(/\/api\/inherit\/jobs\/.+\/ws/, (ws) => {
      ws.send(JSON.stringify({ type: "snapshot", job: AFTER_CODE() }))
      refuse = () => ws.send(JSON.stringify({
        type: "event",
        event: { step: "upload", status: "failed", error_code: "mysekai_photo_missing", at: new Date().toISOString() },
        job: { ...FAILED_AFTER_CODE(), upload_type: "mysekai", error: { code: "mysekai_photo_missing", message: "后端文案" } },
      }))
    })

    await page.goto("/upload-data")
    await page.getByRole("button", { name: /我已记下|I have written it down/ }).scrollIntoViewIfNeeded()
    await expect(page.getByTestId("inherit-photo-guide")).toHaveCount(0)
    await expect(page.getByTestId("inherit-job-connection")).toHaveAttribute("data-state", "live")
    refuse()
    await expect(page.locator("#inherit-photo-guide-title")).toBeInViewport()
    await expect(page.getByTestId("inherit-photo-guide")).toBeFocused()
    await expect(page.getByTestId("inherit-live")).toHaveText(/烤森拍照任务未完成|The MySekai photo mission is not finished/)
  })

  test("an interrupted transfer still hands over the new code, or leads to the vault", async ({ page }) => {
    await signIn(page, { activeJob: true })
    const ran = { bootstrap: "done", preview: "done", awaiting_confirm: "done", execute: "done", vault_store_credential: "done" } as const
    // The two shapes of the backend's settleInterrupted for a used code.
    let snapshot = job("failed", { ...ran, login: "done", issue_new_code: "done", vault_store_code: "done", fetch_suite: "failed", upload: "skipped", done: "skipped" }, {
      code_state: "used", vault_entry_id: "entry-1", new_code: NEW_CODE,
      error: { code: "job_interrupted", message: "任务已中断：引继已完成，新引继码已签发，但游戏数据没有上传完成" },
    })
    await mockApi(page, { snapshot: () => snapshot })
    await page.routeWebSocket(/\/api\/inherit\/jobs\/.+\/ws/, (ws) => ws.close({ code: 1000 }))

    await page.goto("/upload-data?tab=inherit")
    const error = page.getByTestId("inherit-job-error")
    const validity = page.getByTestId("inherit-code-validity")
    await expect(error).toHaveAttribute("data-code", "job_interrupted")
    await expect(validity).toHaveAttribute("data-validity", "used")
    await expect(page.getByTestId("inherit-job")).toContainText(NEW_CODE.inherit_id)
    await expect(page.getByTestId("inherit-issue-failed")).toHaveCount(0)

    snapshot = job("failed", { ...ran, login: "failed", issue_new_code: "skipped" }, {
      code_state: "used", vault_entry_id: "entry-1",
      warnings: [{ code: "issue_code_failed", message: "未能签发新引继码" }],
      error: { code: "job_interrupted", message: "任务已中断：引继已完成，账号凭据已保存到保险库，请在保险库重新签发引继码" },
    })
    await page.reload()
    await expect(page.getByTestId("inherit-issue-failed")).toContainText(/重新签发|Re-issue/)
    await expect(page.getByTestId("inherit-issue-failed").getByRole("button")).toBeVisible()
    await expect(validity).toHaveAttribute("data-validity", "used")
  })

  test("asks an account without a password for a vault PIN, set twice the first time", async ({ page }) => {
    await signIn(page, { activeJob: true })
    const pinJob = () => ({ ...AWAITING(), unlock: { kind: "pin", initialized: false } })
    await mockApi(page, { snapshot: pinJob, vault: { initialized: false, kind: "pin", entries: [] } })
    const confirmFrames: unknown[] = []
    await page.routeWebSocket(/\/api\/inherit\/jobs\/.+\/ws/, (ws: WebSocketRoute) => {
      ws.send(JSON.stringify({ type: "snapshot", job: pinJob() }))
      ws.onMessage((raw) => {
        const frame = JSON.parse(String(raw)) as Record<string, unknown>
        if (frame.type === "confirm") confirmFrames.push(frame)
      })
    })

    await page.goto("/upload-data?tab=inherit")
    const fields = page.getByTestId("inherit-confirm").getByTestId("inherit-unlock")
    await expect(fields).toHaveAttribute("data-kind", "pin")
    await expect(fields).toHaveAttribute("data-creating", "true")
    // No password wording or password recovery for an account that has no password.
    await expect(fields.getByText(/^(Haruki 工具箱登录密码|Haruki Toolbox sign-in password)$/)).toHaveCount(0)
    await expect(fields.getByText(/^(设置保险库 PIN|Set a vault PIN)$/)).toBeVisible()
    await expect(fields.getByTestId("inherit-unlock-forgot-password")).toHaveCount(0)
    await expect(fields).toContainText(/Google、Apple 或通行密钥|Google, Apple or a passkey/)
    await expect(fields).toContainText(/PIN 无法找回|cannot be recovered/)

    await page.locator("#inherit-confirm-secret").fill("my-vault-pin")
    await page.locator("#inherit-confirm-repeat").fill("my-vault-pim")
    await page.getByRole("button", { name: /确认并执行引继|Confirm and transfer/ }).click()
    await expect(page.locator("#inherit-confirm-repeat-error")).toBeVisible()
    expect(confirmFrames).toEqual([])

    await page.locator("#inherit-confirm-repeat").fill("my-vault-pin")
    await page.getByRole("button", { name: /确认并执行引继|Confirm and transfer/ }).click()
    await expect.poll(() => confirmFrames).toEqual([{ type: "confirm", vault_pin: "my-vault-pin" }])
  })

  test("sets a new PIN after a forgotten one is reset in the confirm step", async ({ page }) => {
    await signIn(page, { activeJob: true })
    // The job was created while the PIN vault existed; its hint stays "initialized".
    const pinJob = () => ({ ...AWAITING(), unlock: { kind: "pin", initialized: true } })
    const vault: VaultMock = { initialized: true, kind: "pin", entries: [] }
    const calls = await mockApi(page, {
      snapshot: pinJob,
      vault,
      extra: (route, url, method) => {
        if (url.pathname === "/api/inherit/vault/key/reset" && method === "POST") {
          vault.initialized = false
          return route.fulfill(envelope({ destroyed_entries: 1 }))
        }
      },
    })
    await page.routeWebSocket(/\/api\/inherit\/jobs\/.+\/ws/, (ws) => {
      ws.send(JSON.stringify({ type: "snapshot", job: pinJob() }))
    })

    await page.goto("/upload-data?tab=inherit")
    const fields = page.getByTestId("inherit-confirm").getByTestId("inherit-unlock")
    await expect(fields).toHaveAttribute("data-kind", "pin")
    await expect(fields).toHaveAttribute("data-creating", "false")
    await expect(page.locator("#inherit-confirm-repeat")).toHaveCount(0)

    await fields.getByTestId("inherit-unlock-forgot-pin").getByRole("button").click()
    const dialog = page.getByRole("alertdialog")
    // A PIN account confirms the reset without a password.
    await expect(dialog.locator("#inherit-vault-reset-password")).toHaveCount(0)
    await dialog.getByRole("checkbox").click()
    await dialog.getByRole("button", { name: /重置并删除全部记录|Reset and delete all records/ }).click()
    await expect(dialog).toBeHidden()
    expect(calls.find((call) => call.path === "/api/inherit/vault/key/reset")?.body).toEqual({ confirm: true })

    // The vault is gone: the confirm step now sets a new PIN, typed twice.
    await expect(fields).toHaveAttribute("data-creating", "true")
    await expect(page.locator("#inherit-confirm-repeat")).toBeVisible()
  })

  test("shows, re-issues and destroys vault entries", async ({ page }) => {
    await signIn(page)
    const entry = {
      id: "entry-1",
      server: "jp",
      game_user_id_masked: "16*************363",
      job_id: JOB_ID,
      created_at: new Date().toISOString(),
      credential_expires_at: new Date(Date.now() + 6 * 86_400_000).toISOString(),
      has_code: true,
      code_issued_at: new Date().toISOString(),
      code_expires_at: new Date(Date.now() + 20 * 3_600_000).toISOString(),
      readable: true,
      pending: false,
    }
    const vault: VaultMock = { initialized: true, entries: [entry] }
    const calls = await mockApi(page, {
      vault,
      extra: (route, url, method) => {
        if (url.pathname === "/api/inherit/vault/entries/entry-1/reveal") {
          const body = route.request().postDataJSON() as { password?: string }
          if (body.password !== "toolbox-pw") return route.fulfill(problem(403, "password_invalid", "密码错误"))
          return route.fulfill(envelope({ inherit_id: "VAULTCODE1234567", password: "VaultPass99", code_expires_at: entry.code_expires_at }))
        }
        if (url.pathname === "/api/inherit/vault/entries/entry-1/reissue") {
          return route.fulfill(envelope({
            inherit_id: "REISSUED12345678",
            password: "Reissued0000",
            code_expires_at: entry.code_expires_at,
            warnings: [{ code: "vault_store_failed", message: "保存失败" }],
          }))
        }
        if (url.pathname === "/api/inherit/vault/entries/entry-1" && method === "DELETE") {
          vault.entries = []
          return route.fulfill(envelope(null, 200, "destroyed"))
        }
      },
    })

    await page.goto("/upload-data?tab=inherit")
    const row = page.getByTestId("inherit-vault-entry")
    await expect(row).toContainText("16*************363")

    await row.getByRole("button", { name: /查看引继码|Show code/ }).click()
    const dialog = page.getByRole("alertdialog")
    await dialog.locator("#inherit-vault-unlock-secret").fill("wrong")
    await dialog.getByRole("button", { name: /显示引继码|Show code/ }).click()
    await expect(dialog.locator("#inherit-vault-unlock-secret-error")).toBeVisible()
    await expect(dialog.locator("#inherit-vault-unlock-secret-error")).toHaveText(/不是游戏的引继密码|not the game's transfer password/)
    await dialog.locator("#inherit-vault-unlock-secret").fill("toolbox-pw")
    await dialog.getByRole("button", { name: /显示引继码|Show code/ }).click()
    await expect(dialog).toBeHidden()
    await expect(page.getByTestId("inherit-vault-code-entry-1-id")).toHaveText("VAULTCODE1234567")

    await row.getByRole("button", { name: /重新签发|Re-issue/ }).click()
    await dialog.locator("#inherit-vault-unlock-secret").fill("toolbox-pw")
    await dialog.getByRole("button", { name: /重新签发|Re-issue/ }).click()
    await expect(page.getByTestId("inherit-vault-code-entry-1-id")).toHaveText("REISSUED12345678")
    // The vault could not keep it: the card insists on writing it down.
    await expect(row.getByText(/立即记下这组引继码|Write this code down now/)).toBeVisible()
    expect(await isUpdateHeld(page)).toBe(true)
    const reissue = calls.find((call) => call.path.endsWith("/reissue"))
    expect(reissue?.body).toEqual({ password: "toolbox-pw", new_password_mode: "random" })

    await row.getByRole("button", { name: /我已在设备上恢复|I recovered it on my device/ }).click()
    await page.getByRole("alertdialog").getByRole("button", { name: /确认删除|Delete/ }).click()
    await expect(page.getByTestId("inherit-vault-entry")).toHaveCount(0)
    expect(await isUpdateHeld(page)).toBe(false)
    expect(calls.some((call) => call.method === "DELETE" && call.path === "/api/inherit/vault/entries/entry-1")).toBe(true)
  })
})
