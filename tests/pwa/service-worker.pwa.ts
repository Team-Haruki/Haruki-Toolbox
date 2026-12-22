import type { Page } from "@playwright/test"
import { expect, pageInstead, test } from "./site"

const HOME = /^(Haruki 工具箱|Haruki Toolbox)$/
const ABOUT = /^(关于|About)/
const UPDATE_PROMPT = /^(发现新版本|New version available)$/
const UPDATE_ACTION = /^(更新应用|Update app)$/
const PAGE_ERROR = "页面出错了"
const OFFLINE_CHUNK = "当前处于离线状态"
const CHUNK_ERROR = /^(部分页面内容加载失败|Part of the page failed to load)$/

const PIXEL = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64")

async function openHome(page: Page) {
  await page.goto("/")
  await expect(page.getByRole("heading", { name: HOME })).toBeVisible()
}

/** Opens the home page and waits until the worker answers its requests. */
async function openControlled(page: Page) {
  await openHome(page)
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null)
}

function openAbout(page: Page) {
  return page.locator("[data-slot=sidebar]").getByRole("link", { name: ABOUT }).click()
}

function entryScript(page: Page) {
  return page.locator("script[type=module][src]").first().getAttribute("src").then((src) => src ?? "")
}

function countDocuments(page: Page) {
  const counter = { loads: 0 }
  page.on("request", (request) => {
    if (request.isNavigationRequest() && request.frame() === page.mainFrame()) {
      counter.loads += 1
    }
  })
  return counter
}

function cachedType(page: Page, path: string) {
  return page.evaluate(async (url) => (await caches.match(url))?.headers.get("content-type") ?? null, path)
}

/** The pages the workers keep for starting without a connection. */
function storedShells(page: Page) {
  return page.evaluate(async () => {
    const texts: string[] = []
    for (const name of await caches.keys()) {
      const cache = await caches.open(name)
      for (const response of await cache.matchAll("/index.html", { ignoreSearch: true })) {
        texts.push(await response.text())
      }
    }
    return texts.join("\n")
  })
}

test("opens without a connection once it has been used", async ({ page, site }) => {
  await openControlled(page)
  // The first visit loaded its files before there was a worker to keep them.
  await page.reload()
  await expect(page.getByRole("heading", { name: HOME })).toBeVisible()
  await openAbout(page)
  await expect(page.getByRole("heading", { name: ABOUT, level: 1 })).toBeVisible()

  await site.close()
  await page.reload()
  await expect(page.getByRole("heading", { name: ABOUT, level: 1 })).toBeVisible()
  await page.goto("/")
  await expect(page.getByRole("heading", { name: HOME })).toBeVisible()
})

test("never keeps a page the host sent for a missing chunk", async ({ page, site }) => {
  const chunk = site.chunk("About")
  const restore = site.override(chunk, pageInstead)
  await openControlled(page)
  const documents = countDocuments(page)

  // One reload on its own, straight into the page that was asked for; then it asks.
  await openAbout(page)
  await expect(page.getByText(CHUNK_ERROR).or(page.getByText(PAGE_ERROR)).first()).toBeVisible()
  await expect(page).toHaveURL("/about")
  expect(documents.loads).toBeLessThanOrEqual(2)
  expect(await cachedType(page, chunk)).toBeNull()

  restore()
  await page.reload()
  await expect(page.getByRole("heading", { name: ABOUT, level: 1 })).toBeVisible()
  expect(await cachedType(page, chunk)).toContain("javascript")
})

test("does not use a page that an older worker stored as a chunk", async ({ page, site }) => {
  const chunk = site.chunk("About")
  await openControlled(page)
  await page.evaluate(async (url) => {
    const cache = await caches.open("app-assets-v1")
    await cache.put(url, new Response("<!doctype html>", { headers: { "content-type": "text/html" } }))
  }, chunk)
  const documents = countDocuments(page)

  await openAbout(page)
  await expect(page.getByRole("heading", { name: ABOUT, level: 1 })).toBeVisible()
  expect(documents.loads).toBe(0)
  expect(await cachedType(page, chunk)).toContain("javascript")
})

test("offers a new build and changes to it", async ({ page, site }) => {
  await openControlled(page)
  const before = await entryScript(page)

  site.deploy()
  await page.evaluate(() => window.dispatchEvent(new Event("online")))
  await expect(page.getByText(UPDATE_PROMPT)).toBeVisible()
  expect(await entryScript(page)).toBe(before)

  await page.getByRole("button", { name: UPDATE_ACTION }).click()
  await expect.poll(() => entryScript(page).catch(() => before)).not.toBe(before)
  await expect(page.getByRole("heading", { name: HOME })).toBeVisible()
  // The new worker is installed as well, with the new page for the next time without a connection.
  // (Chromium lets it take over only once the old one has nothing left to do, which can take a while.)
  await expect.poll(() => storedShells(page)).toContain(await entryScript(page))
})

test("opens a page whose chunk went with the previous build", async ({ page, site }) => {
  await openControlled(page)
  const documents = countDocuments(page)

  const chunk = site.chunk("About")
  site.deploy()
  // Unless the background download was there first, which would do without the reload.
  await page.evaluate(async (url) => (await caches.open("app-assets-v1")).delete(url), chunk)
  await openAbout(page)
  await expect(page.getByRole("heading", { name: ABOUT, level: 1 })).toBeVisible()
  await expect(page.getByText(CHUNK_ERROR)).toHaveCount(0)
  expect(documents.loads).toBe(1)
})

test("asks again for a dialog that could not be loaded without a connection", async ({ context, page, site }) => {
  const restore = site.override(site.chunk("GlobalSearchDialog"), (response) => response.destroy())
  await openControlled(page)
  const documents = countDocuments(page)
  const search = page.getByRole("button", { name: "快速搜索" })

  await context.setOffline(true)
  await search.click()
  await expect(page.getByText(OFFLINE_CHUNK)).toBeVisible()
  await expect(page.getByRole("heading", { name: HOME })).toBeVisible()

  await context.setOffline(false)
  restore()
  await search.click()
  await expect(page.getByRole("dialog")).toBeVisible()
  expect(documents.loads).toBe(0)
})

test("lets a script read an image that an <img> stored first", async ({ context, page }) => {
  const image = "https://images.haruki.seiunx.com/e2e/jacket.png"
  let answered = 0
  await context.route(image, (route) => {
    answered += 1
    return route.fulfill({ contentType: "image/png", headers: { "access-control-allow-origin": "*" }, body: PIXEL })
  })
  await openControlled(page)

  await page.evaluate((url) => new Promise((resolve, reject) => {
    const element = new Image()
    element.onload = resolve
    element.onerror = reject
    element.src = url
  }), image)
  // Kept by the worker after it has answered.
  await expect.poll(() => page.evaluate(async (url) => !!await caches.match(url), image)).toBe(true)
  expect(answered).toBe(1)

  expect(await page.evaluate(async (url) => (await (await fetch(url)).blob()).type, image)).toBe("image/png")
})
