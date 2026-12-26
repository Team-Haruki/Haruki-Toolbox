import { expect, test } from "./site"

const ABOUT = /^(关于|About)/

test("sends nothing on pages that are not counted, and never asks for Google's script", async ({ page, outside }) => {
  const analytics = () => outside.filter((url) => /googletagmanager|google-analytics/.test(url)).map((url) => new URL(url).host)

  for (const address of ["/device?user_code=secret", "/user/error?id=secret"]) {
    await page.goto(address)
    await expect(page.locator("[data-boot-screen]")).toHaveCount(0)
    await expect(page).toHaveURL(new RegExp(`^[^?]*${address.split("?")[0]}`))
  }
  expect(analytics()).toEqual([])

  await page.goto("/about")
  await expect.poll(analytics).toEqual(["www.google-analytics.com"])
})

test("reports the visits of counted pages without what else their address says", async ({ page, outside, site }) => {
  const reported = () => outside
    .filter((url) => url.startsWith("https://www.google-analytics.com/"))
    .map((url) => new URL(url).searchParams)
    .map((hit) => [hit.get("en"), hit.get("dl"), hit.get("dr"), hit.get("_s")])

  await page.goto("/cards?q=someone")
  await expect.poll(reported).toEqual([["page_view", `${site.origin}/cards`, "", "1"]])
  await page.locator("[data-slot=sidebar]").getByRole("link", { name: ABOUT }).click()
  await expect(page.getByRole("heading", { name: ABOUT, level: 1 })).toBeVisible()
  await page.goBack()
  await expect(page).toHaveURL(/\/cards\?q=someone/)

  await expect.poll(reported).toEqual([
    ["page_view", `${site.origin}/cards`, "", "1"],
    ["page_view", `${site.origin}/about`, `${site.origin}/cards`, "2"],
    ["page_view", `${site.origin}/cards`, `${site.origin}/about`, "3"],
  ])
  const titles = outside.filter((url) => url.includes("/g/collect")).map((url) => new URL(url).searchParams.get("dt"))
  expect(titles[1]).toMatch(ABOUT)
})
