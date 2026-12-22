import { writeFile } from "node:fs/promises"
import { expect, test } from "@playwright/test"
import { signIn } from "./session"
import type { Page } from "@playwright/test"

// Signs in a test user and serves one write-target listing: an own verified JP
// account, an unverified EN one and a JP account granted by someone else.
async function mockManualUploadTargets(page: Page) {
  const state = { writeListingRequested: false }
  await page.route("**/*", (handler) => {
    const url = new URL(handler.request().url())
    if (url.host === "127.0.0.1:4173") {
      return handler.continue()
    }
    if (url.pathname.includes("/api/user/toolbox-test/accessible-game-accounts")) {
      if (url.searchParams.get("action") === "write") {
        state.writeListingRequested = true
      }
      return handler.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          status: 200,
          message: "ok",
          updatedData: {
            generatedAt: "2026-10-06T00:00:00Z",
            total: 3,
            accounts: [
              { server: "jp", gameUserId: "123456", ownership: "own", verified: true, isDefault: true, capabilities: {}, writeCapabilities: { suite: {}, mysekai: {} }, owner: null },
              { server: "en", gameUserId: "222222", ownership: "own", verified: false, isDefault: false, capabilities: {}, writeCapabilities: {}, owner: null },
              { server: "jp", gameUserId: "987654321987654321", ownership: "granted", verified: true, isDefault: false, capabilities: {}, writeCapabilities: { suite: { expiresAt: "2026-11-01T00:00:00Z" } }, owner: null },
            ],
          },
        }),
      })
    }
    return handler.abort()
  })
  await signIn(page, {
    name: "Upload test",
    userId: "toolbox-test",
    gameAccountBindings: [
      { server: "jp", userId: 123456, verified: true, isDefault: true },
      { server: "en", userId: 222222, verified: false },
    ],
  })

  return state
}

// The manual upload tab lists accounts from the write-targets endpoint and
// gates uploads purely on writeCapabilities: a received write grant is
// selectable, an unverified own binding is listed but disabled.
test("manual upload selector offers write grants and disables unwritable accounts", async ({ page }) => {
  const state = await mockManualUploadTargets(page)
  await page.goto("/upload-data?tab=file")

  // The account selector is the first combobox on the file tab (data type follows it).
  const trigger = page.getByRole("combobox").first()
  await expect(trigger).toContainText("123456")
  expect(state.writeListingRequested).toBe(true)

  await trigger.click()
  const listbox = page.getByRole("listbox")
  await expect(listbox).toContainText(/我的绑定账号|My bound accounts/)
  await expect(listbox).toContainText(/他人授权的账号|Granted to me/)

  // Unverified own binding: present but not selectable.
  const unverified = page.getByRole("option", { name: /222222/ })
  await expect(unverified).toHaveAttribute("aria-disabled", "true")

  // Suite-only write grant: selectable, and the uid survives as a string
  // beyond Number.MAX_SAFE_INTEGER.
  await page.getByRole("option", { name: /987654321987654321/ }).click()
  await expect(trigger).toContainText("987654321987654321")
  await expect(trigger).toContainText(/授权|Granted/)
  await expect(page.getByText(/他人授权给你的账号|granted to you by another user/)).toBeVisible()
})

// Desktop users drop the capture file straight onto the file field: the hidden
// input receives it and the field shows the file name, as if it had been picked.
test("manual upload accepts a file dropped onto the file field", async ({ page }) => {
  await mockManualUploadTargets(page)
  await page.goto("/upload-data?tab=file")

  const zone = page.getByTestId("upload-drop-zone")
  await expect(zone).toBeVisible()
  await expect(page.getByTestId("upload-file-name")).toContainText(/未选择文件|No file selected/)

  const dataTransfer = await page.evaluateHandle(() => {
    const transfer = new DataTransfer()
    transfer.items.add(new File(["suite"], "suite-20261109.bin", { type: "application/octet-stream" }))
    return transfer
  })
  await zone.dispatchEvent("dragenter", { dataTransfer })
  await expect(zone).toHaveAttribute("data-drag-over", "true")
  await zone.dispatchEvent("drop", { dataTransfer })

  await expect(zone).not.toHaveAttribute("data-drag-over", "true")
  await expect(page.getByTestId("upload-file-name")).toContainText("suite-20261109.bin")
})

const captureFile = (name: string) => ({ name, mimeType: "application/octet-stream", buffer: Buffer.from("suite") })

// Backend 9.9.0 stores nothing while too many large uploads are decoded: the
// file stays chosen and the button says when to try again.
test("a busy server keeps the chosen file and offers the upload again after the wait", async ({ page }) => {
  await page.clock.install()
  await mockManualUploadTargets(page)
  // The gateway does not expose Retry-After, so the page goes by the message.
  const replies = [
    { status: 503, message: "too many large uploads are being processed, please try again later" },
    { status: 200, message: "ok" },
  ]
  let uploads = 0
  await page.route("**/api/manual/jp/123456/suite/upload", async (route) => {
    const cors = {
      "access-control-allow-origin": route.request().headers().origin,
      "access-control-allow-credentials": "true",
      "access-control-allow-headers": "content-type",
      "retry-after": "10",
    }
    if (route.request().method() === "OPTIONS") return route.fulfill({ status: 204, headers: cors })
    const reply = replies[uploads++]
    return route.fulfill({ status: reply.status, headers: cors, json: reply })
  })
  await page.goto("/upload-data?tab=file")
  await expect(page.getByRole("combobox").first()).toContainText("123456")
  await page.locator("#file-upload").setInputFiles(captureFile("suite.bin"))

  const submit = page.getByTestId("upload-submit")
  await submit.click()
  await expect(page.getByText(/这次没有保存。请在 10 秒后重试|nothing was saved. Try again in 10 s/)).toBeVisible()
  await expect(submit).toBeDisabled()
  await expect(submit).toContainText(/(\d+) 秒后可重试|Retry in \d+ s/)
  await expect(page.getByTestId("upload-file-name")).toContainText("suite.bin")

  await page.clock.runFor(11_000)
  await expect(submit).toBeEnabled()
  expect(uploads).toBe(1)
  await submit.click()
  await expect(page.getByTestId("upload-file-name")).toContainText(/未选择文件|No file selected/)
  expect(uploads).toBe(2)
})

test("a file the server found too large is not offered again", async ({ page }) => {
  await mockManualUploadTargets(page)
  await page.route("**/api/manual/jp/123456/suite/upload", (route) => route.fulfill({
    status: 413,
    headers: {
      "access-control-allow-origin": route.request().headers().origin,
      "access-control-allow-credentials": "true",
      "access-control-allow-headers": "content-type",
    },
    json: { status: 413, message: "upload is too large" },
  }))
  await page.goto("/upload-data?tab=file")
  await expect(page.getByRole("combobox").first()).toContainText("123456")
  await page.locator("#file-upload").setInputFiles(captureFile("huge.bin"))
  const submit = page.getByTestId("upload-submit")
  await submit.click()
  await expect(page.locator("#file-upload-error")).toContainText(/数据太大|too large/)
  await expect(submit).toBeDisabled()

  await page.locator("#file-upload").setInputFiles(captureFile("suite.bin"))
  await expect(page.locator("#file-upload-error")).toHaveCount(0)
  await expect(submit).toBeEnabled()
})

// A new capture is often saved over the refused one. Chromium itself picks the
// file here: Playwright's setInputFiles sends a change event the browser would not.
test("a new capture under the name of a refused one can be chosen", async ({ page }, testInfo) => {
  await mockManualUploadTargets(page)
  const replies = [{ status: 413, message: "upload is too large" }, { status: 200, message: "ok" }]
  await page.route("**/api/manual/jp/123456/suite/upload", (route) => {
    const headers = {
      "access-control-allow-origin": route.request().headers().origin,
      "access-control-allow-credentials": "true",
      "access-control-allow-headers": "content-type",
    }
    if (route.request().method() === "OPTIONS") return route.fulfill({ status: 204, headers })
    const reply = replies.shift()!
    return route.fulfill({ status: reply.status, headers, json: reply })
  })
  const capture = testInfo.outputPath("suite.bin")
  const devtools = await page.context().newCDPSession(page)
  const choose = async (content: string) => {
    await writeFile(capture, content)
    const { root } = await devtools.send("DOM.getDocument")
    const { nodeId } = await devtools.send("DOM.querySelector", { nodeId: root.nodeId, selector: "#file-upload" })
    await devtools.send("DOM.setFileInputFiles", { nodeId, files: [capture] })
  }

  await page.goto("/upload-data?tab=file")
  await expect(page.getByRole("combobox").first()).toContainText("123456")
  await choose("too large")
  const submit = page.getByTestId("upload-submit")
  await submit.click()
  await expect(page.locator("#file-upload-error")).toBeVisible()
  await expect(submit).toBeDisabled()

  await choose("suite")
  await expect(page.locator("#file-upload-error")).toHaveCount(0)
  await expect(page.getByTestId("upload-file-name")).toContainText("suite.bin")
  await submit.click()
  await expect(page.getByTestId("upload-file-name")).toContainText(/未选择文件|No file selected/)
  expect(replies).toHaveLength(0)
})

// The method picker is the page's tab list: choosing a method swaps the panel
// and keeps the choice in the URL, so tutorials can link straight to one.
test("upload page switches methods from the picker and keeps the choice in the URL", async ({ page }) => {
  await page.goto("/upload-data")

  const ios = page.getByTestId("upload-method-ios")
  await expect(ios).toHaveAttribute("data-state", "active")
  await expect(page.getByRole("heading", { level: 2, name: /^iOS/ })).toBeVisible()

  await page.getByTestId("upload-method-proxy").click()
  await expect(page).toHaveURL(/[?&]tab=proxy/)
  await expect(page.getByTestId("harukiproxy-upgrade-warning")).toBeVisible()

  // Every device has its v3.0.1 download and at least one guide from the docs.
  // The docs host cannot open a page with a dot in its name directly, so the guides use the dot-free addresses.
  for (const [device, file, guides] of [
    ["android", "android-arm64.apk", ["android", "android-india"]],
    ["windows", "windows-x64.zip", ["pc-v3"]],
    ["mac", "macos-arm64.zip", ["pc-v3", "pc-v3#macos"]],
  ] as const) {
    const row = page.getByTestId(`harukiproxy-device-${device}`)
    await expect(row.locator(`a[href$="HarukiProxy-v3.0.1-${file}"]`)).toHaveCount(1)
    const guideLinks = row.locator('a[href^="https://neo.haruki.seiunx.com/haruki-proxy/"]')
    await expect(guideLinks.first()).toBeVisible()
    expect(await guideLinks.evaluateAll((links) => links.map((link) => link.getAttribute("href"))))
      .toEqual(guides.map((guide) => `https://neo.haruki.seiunx.com/haruki-proxy/${guide}`))
  }
  await expect(page.getByTestId("harukiproxy-guide-index")).toHaveAttribute("href", "https://neo.haruki.seiunx.com/haruki-proxy/")

  await page.getByTestId("upload-method-file").click()
  await expect(page).toHaveURL(/[?&]tab=file/)
  await expect(page.getByTestId("upload-drop-zone")).toBeVisible()

  // Usage questions go to the groups, bugs and account problems to tickets.
  await expect(page.getByTestId("upload-help").getByRole("link")).toHaveAttribute("href", "/tickets")
})
