import type { Page } from "@playwright/test"
import { leavePausedSong, player, playSong } from "../e2e/song"
import { expect, pageInstead, serverError, test, type Answer } from "./site"

const HOME = /^(Haruki 工具箱|Haruki Toolbox)$/
const ABOUT = /^(关于|About)/
const UPDATE_PROMPT = /^(发现新版本|New version available)$/
const UPDATE_ACTION = /^(更新应用|Update app)$/
const PAGE_ERROR = "页面出错了"
const OFFLINE_CHUNK = "当前处于离线状态"
const CHUNK_ERROR = /^(部分页面内容加载失败|Part of the page failed to load)$/
const RELOAD_ACTION = "刷新页面"
const OPEN_FAILED = "页面打开失败"

/** A chunk whose own code fails while it is loaded. */
const brokenChunk: Answer = (response) => {
  response.writeHead(200, { "content-type": "text/javascript" }).end("missingName()")
}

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

/** What an older worker did with the page a host sent for a missing chunk. */
function storePageAs(page: Page, path: string) {
  return page.evaluate(async (url) => {
    const cache = await caches.open("app-assets-v1")
    await cache.put(url, new Response("<!doctype html>", { headers: { "content-type": "text/html" } }))
  }, path)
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
  await storePageAs(page, chunk)
  const documents = countDocuments(page)

  await openAbout(page)
  await expect(page.getByRole("heading", { name: ABOUT, level: 1 })).toBeVisible()
  expect(documents.loads).toBe(0)
  expect(await cachedType(page, chunk)).toContain("javascript")
})

test("offers a new build and changes to it", async ({ page, site }) => {
  await openControlled(page)
  const before = await entryScript(page)
  // From a build before this one, so nobody asks for it: only the change to the new build drops it.
  const gone = "/assets/Gone-0a1b2c3d.js"
  await storePageAs(page, gone)

  site.deploy()
  await page.evaluate(() => window.dispatchEvent(new Event("online")))
  await expect(page.getByText(UPDATE_PROMPT)).toBeVisible()
  expect(await entryScript(page)).toBe(before)

  await page.getByRole("button", { name: UPDATE_ACTION }).click()
  await expect.poll(() => entryScript(page).catch(() => before)).not.toBe(before)
  await expect(page.getByRole("heading", { name: HOME })).toBeVisible()
  expect(await cachedType(page, gone)).toBeNull()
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

test("asks before the missing chunk of a page ends the music", async ({ page, site }) => {
  const restore = site.override(site.chunk("About"), pageInstead)
  await leavePausedSong(page)
  await openControlled(page)
  await playSong(page)
  const documents = countDocuments(page)

  await openAbout(page)
  await expect(page.getByText(CHUNK_ERROR)).toBeVisible()
  await expect(player(page)).toHaveAttribute("data-status", "playing")
  expect(documents.loads).toBe(0)

  // The answer goes to the page that was asked for.
  restore()
  await page.getByRole("button", { name: RELOAD_ACTION }).click()
  await expect(page.getByRole("heading", { name: ABOUT, level: 1 })).toBeVisible()
  expect(documents.loads).toBe(1)
})

test("keeps typed text when a chunk is missing after a navigation that failed", async ({ context, page, site }) => {
  site.override(site.chunk("GlobalSearchDialog"), pageInstead)
  site.override(site.chunk("About"), (response) => response.destroy())
  await openControlled(page)
  const documents = countDocuments(page)

  await context.setOffline(true)
  await openAbout(page)
  await expect(page.getByText(OFFLINE_CHUNK)).toBeVisible()
  await context.setOffline(false)

  // Any text field counts; this one stands in for a form.
  await page.evaluate(() => {
    const field = document.createElement("textarea")
    field.setAttribute("aria-label", "draft")
    document.body.append(field)
  })
  await page.getByLabel("draft").fill("half-written ticket")
  await page.getByRole("button", { name: "快速搜索" }).click()
  await expect(page.getByText(CHUNK_ERROR)).toBeVisible()
  await page.waitForTimeout(500)
  expect(documents.loads).toBe(0)
  await expect(page).toHaveURL("/")
  await expect(page.getByLabel("draft")).toHaveValue("half-written ticket")
})

test("does not reload for an error in a chunk's own code", async ({ page, site }) => {
  site.override(site.chunk("About"), brokenChunk)
  await openControlled(page)
  const documents = countDocuments(page)

  await openAbout(page)
  await expect(page.getByText(OPEN_FAILED)).toBeVisible()
  await page.waitForTimeout(500)
  expect(documents.loads).toBe(0)
  await expect(page).toHaveURL("/")
})

test("leaves the address with the Afdian code to the browser", async ({ page }) => {
  await openControlled(page)
  expect((await page.goto("/about"))?.fromServiceWorker()).toBe(true)
  expect((await page.goto("/user/afdian/callback?code=c&state=s"))?.fromServiceWorker()).toBe(false)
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

test("does without the music that was playing before a reload when its code does not come", async ({ page, site }) => {
  const restore = site.override(site.chunk("useMusicQueue"), serverError)
  await leavePausedSong(page)
  await openControlled(page)
  const documents = countDocuments(page)
  const refused = page.waitForResponse((response) => response.url().endsWith(site.chunk("useMusicQueue")))
  await openAbout(page)
  await refused
  await expect(page.getByRole("heading", { name: ABOUT, level: 1 })).toBeVisible()
  await page.waitForTimeout(500)
  expect(documents.loads).toBe(0)
  await expect(page.getByText(CHUNK_ERROR)).toHaveCount(0)
  await expect(player(page)).toHaveCount(0)

  // The next page asks again.
  restore()
  await page.locator("[data-slot=sidebar]").getByRole("link", { name: /^首页$/ }).click()
  await expect(player(page)).toBeVisible()
  expect(documents.loads).toBe(0)
})

test("loads nothing of the music player for a visitor without music", async ({ context, page, site }) => {
  const asked: string[] = []
  // The background download asks with `fetch`; the app imports its parts.
  context.on("request", (request) => {
    if (request.resourceType() === "script") asked.push(new URL(request.url()).pathname)
  })
  await openControlled(page)
  await openAbout(page)
  await expect(page.getByRole("heading", { name: ABOUT, level: 1 })).toBeVisible()
  expect(asked).toContain(site.chunk("About"))
  for (const name of ["useMusicQueue", "GlobalMusicPlayer", "MusicPlaylistAddDialog"]) {
    expect(asked).not.toContain(site.chunk(name))
  }
})

test("leaves the 3D engine out of what is loaded in the background", async ({ request, site }) => {
  const { files } = await (await request.get(`${site.origin}/asset-manifest.json`)).json() as { files: { url: string }[] }
  const urls = files.map(({ url }) => url)
  expect(urls).toContain(site.chunk("CostumeDressup"))
  expect(site.chunk("haruki-3d-engine-costume-shop")).toBeTruthy()
  expect(urls.filter((url) => /haruki-3d-engine|originalPartWorker|Sekai_Live_/.test(url))).toEqual([])
})

test("reports a dialog that did not come only once it was asked for", async ({ page, site }) => {
  const restore = site.override(site.chunk("HomeSettingsDialog"), serverError)
  await openControlled(page)
  const documents = countDocuments(page)
  const settings = page.getByRole("button", { name: /^(设置|Settings)$/ })

  const refused = page.waitForResponse((response) => response.url().endsWith(site.chunk("HomeSettingsDialog")))
  await settings.hover()
  await refused
  await page.waitForTimeout(500)
  expect(documents.loads).toBe(0)
  await expect(page.getByText(CHUNK_ERROR)).toHaveCount(0)

  restore()
  await settings.click()
  await expect(page.getByRole("dialog")).toBeVisible()
  expect(documents.loads).toBe(0)
})
