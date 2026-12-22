import { expect, serverError, test, type Answer } from "./site"

const HOME = /^(Haruki 工具箱|Haruki Toolbox)$/
const ABOUT = /^(关于|About)/
const BOOT_FAILED = "页面加载失败，点此重试"
const PAGE_ERROR = "页面出错了"

/** A view that throws while it is set up. */
const brokenView: Answer = (response) => {
  response.writeHead(200, { "content-type": "text/javascript" })
    .end("export default { setup() { throw new RangeError('broken view') } }")
}

test("says so when the app cannot start, and starts on a retry", async ({ page, site }) => {
  const restore = site.override(site.entry, serverError)
  await page.goto("/")
  const retry = page.getByRole("button", { name: BOOT_FAILED })
  await expect(retry).toBeVisible()

  restore()
  await retry.click()
  await expect(page.getByRole("heading", { name: HOME })).toBeVisible()
  await expect(retry).toHaveCount(0)
})

test("says so when the first page cannot be loaded", async ({ page, site }) => {
  const restore = site.override(site.chunk("About"), serverError)
  await page.goto("/about")
  await expect(page.getByText(PAGE_ERROR)).toBeVisible()

  restore()
  await page.getByRole("button", { name: "重试" }).click()
  await expect(page.getByRole("heading", { name: ABOUT, level: 1 })).toBeVisible()
})

test("starts in the default language when the reader's cannot be loaded", async ({ page, site }) => {
  await page.addInitScript(() => localStorage.setItem("settings", JSON.stringify({ locale: "en-US" })))
  site.override(site.chunk("en-US-core"), serverError)

  await page.goto("/")
  await expect(page.getByRole("heading", { name: "Haruki 工具箱" })).toBeVisible()
})

test("starts when the browser blocks the site's storage", async ({ page }) => {
  await page.addInitScript(() => {
    for (const name of ["localStorage", "sessionStorage"]) {
      Object.defineProperty(window, name, {
        get() {
          throw new DOMException("The operation is insecure.", "SecurityError")
        },
      })
    }
  })

  await page.goto("/")
  await expect(page.getByRole("heading", { name: HOME })).toBeVisible()
  await page.locator("[data-slot=sidebar]").getByRole("link", { name: ABOUT }).click()
  await expect(page.getByRole("heading", { name: ABOUT, level: 1 })).toBeVisible()
})

test("keeps the layout and offers a retry when a page breaks", async ({ page, site }) => {
  const errors: string[] = []
  page.on("console", (message) => {
    if (message.type() === "error") {
      errors.push(message.text())
    }
  })
  site.override(site.chunk("About"), brokenView)

  await page.goto("/about")
  await expect(page.getByText(PAGE_ERROR)).toBeVisible()
  // With the stack, for whoever looks into it.
  expect(errors.join("\n")).toMatch(/RangeError: broken view\s+at /)

  await page.locator("[data-slot=sidebar]").getByRole("link", { name: /^首页$/ }).click()
  await expect(page.getByRole("heading", { name: HOME })).toBeVisible()
})

test("counts visits of public pages only", async ({ page, outside }) => {
  const analytics = () => outside.filter((url) => /googletagmanager|google-analytics/.test(url))

  for (const address of ["/device?user_code=secret", "/user/error?id=secret"]) {
    await page.goto(address)
    await expect(page.locator("[data-boot-screen]")).toHaveCount(0)
    await expect(page).toHaveURL(new RegExp(`^[^?]*${address.split("?")[0]}`))
  }
  expect(analytics()).toEqual([])

  await page.goto("/about")
  await expect.poll(analytics).toHaveLength(1)
})
