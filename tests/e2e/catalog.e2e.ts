import { expect, test } from "./test"

test("music library route renders its list page", async ({ page }) => {
  await page.goto("/music")

  await expect(page.getByRole("heading", { name: /^(曲库|Music library)$/ })).toBeVisible()
})

test("card catalog route renders its list page", async ({ page }) => {
  await page.goto("/cards")

  await expect(page.getByRole("heading", { name: /卡牌一览|Card catalog/ })).toBeVisible()
})

test("event catalog route renders its list page", async ({ page }) => {
  await page.goto("/events")

  await expect(page.getByRole("heading", { name: /活动图鉴|Event catalog/ })).toBeVisible()
})

test("gacha catalog route renders its list page", async ({ page }) => {
  await page.goto("/gachas")

  await expect(page.getByRole("heading", { name: /卡池图鉴|Gacha catalog/ })).toBeVisible()
})

test("home navigation links into the sekai catalog", async ({ page }) => {
  await page.goto("/")

  // The home tile's name also carries its one-line description.
  await page.getByTestId("home-toolbox").getByRole("link", { name: /^(歌曲一览|Music catalog)/ }).first().click()
  // Catalog pages name their server in the URL so the link is shareable.
  await expect(page).toHaveURL(/\/music(\?region=[a-z]{2})?$/)
})

test("story player route renders with nothing picked", async ({ page }) => {
  await page.goto("/story")

  await expect(page.getByRole("heading", { name: /剧情播放|Story player/ })).toBeVisible()
  await expect(page.getByRole("combobox", { name: /文本语言|Text language/ })).toBeVisible()
  await expect(page).not.toHaveURL(/scenario=/)
})

test("the home page leaves the game data alone until it is asked for", async ({ page }) => {
  await page.goto("/")

  await expect(page.getByTestId("home-live-opt-in")).toBeVisible()
  expect(page.workers()).toEqual([])
})

test("the lists say what is downloading on top of their skeleton", async ({ page }) => {
  await page.route("https://sekai-api-cdn.haruki.seiunx.com/**", (route) => {
    // The files of the version never come, so the lists keep waiting.
    if (!route.request().url().endsWith("/current")) return
    const names = ["cards", "events", "eventCards", "gachas", "gachaCeilItems", "musics", "musicDifficulties", "gameCharacters"]
    return route.fulfill({
      headers: { "access-control-allow-origin": "*" },
      json: { dataVersion: "1.0.0", contentHash: "held", files: names.map((name, index) => ({ name: `${name}.json`, sha256: String(index).repeat(64) })) },
    })
  })

  for (const path of ["/cards", "/events", "/gachas", "/music"]) {
    await page.goto(path)
    const box = page.locator("[data-slot=catalog-download-progress]")
    await expect(box, path).toBeVisible({ timeout: 30_000 })
    const top = (await box.boundingBox())!.y
    const bar = (await page.locator("[data-slot=catalog-results-bar]").boundingBox())!
    const skeleton = (await page.getByRole("main").locator("[data-slot=skeleton]").first().boundingBox())!
    expect(top, path).toBeGreaterThan(bar.y + bar.height)
    // On the skeleton, which it does not push down.
    expect(top, path).toBeGreaterThan(skeleton.y)
    expect(top - skeleton.y, path).toBeLessThan(100)
  }
})
