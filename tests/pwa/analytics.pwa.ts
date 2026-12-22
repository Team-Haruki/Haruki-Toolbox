import { expect, test } from "./site"

const ABOUT = /^(关于|About)/

/**
 * Stands in for Google's tag, with what the real one does by itself for the
 * site's property (page changes from browser history, site search): it reports
 * from the address bar. It asks for the disable flag when it takes an event,
 * and puts its first events off for a moment. Runs in the page.
 */
function standInTag() {
  const DISABLED_FLAG = "ga-disable-G-3VHNZT3G3P"
  const view = window as unknown as Record<string, unknown> & { dataLayer: ArrayLike<unknown>[] }
  let starting = true
  setTimeout(() => {
    starting = false
  }, 100)

  function take(name: string, values: Record<string, string>) {
    if (starting) {
      setTimeout(take, 150, name, values)
    } else if (view[DISABLED_FLAG] !== true) {
      const query = new URLSearchParams({ en: name, ...values })
      void fetch(`https://www.google-analytics.com/g/collect?${query}`, { mode: "no-cors" }).catch(() => undefined)
    }
  }

  let address = location.href
  function readAddress() {
    const from = address
    address = location.href
    if (from !== address) {
      setTimeout(take, 50, "page_view", { page_location: address, page_referrer: from })
    }
  }
  for (const method of ["pushState", "replaceState"] as const) {
    const original = history[method].bind(history)
    history[method] = (...values) => {
      original(...values)
      readAddress()
    }
  }
  addEventListener("popstate", readAddress)

  function read(command: ArrayLike<unknown>) {
    const [kind, name, values] = Array.from(command) as [string, string, Record<string, string>]
    if (kind === "config") {
      const search = new URLSearchParams(location.search).get("q")
      if (search) {
        take("view_search_results", { search_term: search, page_location: location.href })
      }
    } else if (kind === "event") {
      take(name, values)
    }
  }
  view.dataLayer.forEach(read)
  view.dataLayer.push = (...commands) => {
    commands.forEach(read)
    return 0
  }
}

test("does not load the tag on pages that are not counted", async ({ page, outside }) => {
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

test("reports the visits of counted pages, and nothing the tag reads by itself", async ({ context, page, outside, site }) => {
  await context.route("https://www.googletagmanager.com/gtag/js*", (route) => route.fulfill({
    contentType: "text/javascript",
    body: `(${standInTag})()`,
  }))
  const reported = () => outside
    .filter((url) => url.startsWith("https://www.google-analytics.com/"))
    .map((url) => new URL(url).searchParams)
    .map((hit) => [hit.get("en"), hit.get("page_location"), hit.get("page_referrer")])

  await page.goto("/cards?q=someone")
  await expect.poll(reported).toEqual([["page_view", `${site.origin}/cards`, ""]])
  await page.locator("[data-slot=sidebar]").getByRole("link", { name: ABOUT }).click()
  await expect(page.getByRole("heading", { name: ABOUT, level: 1 })).toBeVisible()
  await page.goBack()
  await expect(page).toHaveURL(/\/cards\?q=someone/)

  const visits = [
    ["page_view", `${site.origin}/cards`, ""],
    ["page_view", `${site.origin}/about`, `${site.origin}/cards`],
    ["page_view", `${site.origin}/cards`, `${site.origin}/about`],
  ]
  await expect.poll(reported).toEqual(visits)
  // The tag's own report of the last change comes a moment later.
  await page.waitForTimeout(500)
  expect(reported()).toEqual(visits)
})
