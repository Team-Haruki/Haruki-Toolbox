import { expect, test, type Page } from "./test"
import { visitSignedOut } from "./session"

/** One card, one event and one gacha that know each other, and a character to draw them with. */
function masterFiles(): Record<string, unknown[]> {
  const now = Date.now()
  const day = 86_400_000
  return {
    cards: [{ id: 9001, characterId: 21, cardRarityType: "rarity_4", attr: "cool", prefix: "Smoke card", assetbundleName: "res021_no001", releaseAt: now - 9 * day, cardParameters: [], specialTrainingCosts: [], skillId: 1 }],
    events: [{ id: 9002, eventType: "marathon", name: "Smoke event", assetbundleName: "event_smoke", startAt: now - 2 * day, aggregateAt: now + 6 * day, closedAt: now + 7 * day }],
    eventCards: [{ id: 1, eventId: 9002, cardId: 9001, bonusRate: 0 }],
    gachas: [{ id: 9003, gachaType: "ceil", name: "Smoke gacha", seq: 1, assetbundleName: "gacha_smoke", startAt: now - 2 * day, endAt: now + 6 * day, gachaDetails: [], gachaPickups: [{ id: 1, gachaId: 9003, cardId: 9001 }], gachaCardRarityRates: [], gachaBehaviors: [] }],
    gameCharacters: [{ id: 21, firstName: "Hatsune", givenName: "Miku", unit: "piapro" }],
  }
}

/** Only the master data answers; every other file of it is empty. `gachas` come once `gachasReady` says so. */
async function openCatalogPage(page: Page, path: string, files = masterFiles(), gachasReady?: Promise<void>) {
  const failures: string[] = []
  page.on("pageerror", (error) => failures.push(error.message))
  const names = Object.keys(files)
  const hashes = names.map((_name, index) => String(index + 1).repeat(64))
  await page.route("**/*", async (route) => {
    const url = new URL(route.request().url())
    if (url.host === "127.0.0.1:4173") return route.continue()
    if (url.host !== "sekai-api-cdn.haruki.seiunx.com") {
      // The asset hosts say so to every page, also when asked whether a file exists.
      return route.request().resourceType() === "image" || route.request().method() === "HEAD"
        ? route.fulfill({ status: 404, headers: { "access-control-allow-origin": "*" } })
        : route.abort()
    }
    const name = names[hashes.indexOf(url.pathname.split("/").at(-1) ?? "")]
    if (name === "gachas") await gachasReady
    return route.fulfill({
      contentType: "application/json",
      headers: { "access-control-allow-origin": "*" },
      body: JSON.stringify(url.pathname.endsWith("/current")
        ? { dataVersion: "1.0.0", contentHash: "catalog-details", files: names.map((file, index) => ({ name: `${file}.json`, sha256: hashes[index] })) }
        : name ? files[name] : []),
    })
  })
  await visitSignedOut(page)
  await page.goto(path)
  return failures
}

for (const [name, path, title] of [
  ["card", "/cards/9001", "Smoke card"],
  ["event", "/events/9002", "Smoke event"],
  ["gacha", "/gachas/9003", "Smoke gacha"],
  ["costume", "/costumes", /服装搭配|Costume/],
] as const) {
  test(`the ${name} page loads`, async ({ page }) => {
    const failures = await openCatalogPage(page, path)
    await expect(page.getByRole("main").getByRole("heading", { name: title }).first()).toBeVisible({ timeout: 30_000 })
    expect(failures).toEqual([])
  })
}

test("a picture that does not exist is not asked for again and again", async ({ page }) => {
  const asked: string[] = []
  page.on("request", (request) => {
    const { host, pathname, search } = new URL(request.url())
    if (host.includes("sekai-assets")) asked.push(`${request.method()} ${pathname.split("/").at(-1)}${search}`)
  })
  await openCatalogPage(page, "/gachas/9003")
  await expect(page.getByRole("main").getByRole("heading", { name: "Smoke gacha" }).first()).toBeVisible({ timeout: 30_000 })

  // The banner's last address: every one before it has been given up by then.
  await expect.poll(() => asked).toContain("HEAD bg_gacha9003.png")
  await page.waitForTimeout(3_000)
  expect(asked.filter((request) => request.includes("banner_gacha9003.png"))).toEqual(["HEAD banner_gacha9003.png"])
  expect(asked.filter((request) => request.includes("_retry"))).toEqual([])
})

test("a card's gachas come into the place kept for them, folded when there are many", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 })
  const files = masterFiles() as { cards: { releaseAt: number }[], gachas: { id: number, name: string, startAt: number }[] }
  const [gacha] = files.gachas
  const day = 86_400_000
  files.cards[0].releaseAt = Date.now() - 500 * day
  files.gachas = [1, 2, 3, 4, 5].map((run) => ({ ...gacha, id: run, name: `Run ${run}`, startAt: Date.now() - (500 - run * 90) * day }))
  let answer = () => {}
  const failures = await openCatalogPage(page, "/cards/9001", files, new Promise<void>((resolve) => {
    answer = resolve
  }))

  const section = page.getByTestId("card-related-gachas")
  await expect(section.locator("[data-slot=skeleton]")).toHaveCount(3, { timeout: 30_000 })
  const kept = (await section.boundingBox())!.height
  answer()
  await expect(section.getByRole("link")).toHaveText([/Run 1/, /Run 5/])
  expect((await section.boundingBox())!.height).toBeCloseTo(kept, -1)

  await section.getByRole("button", { name: "还有 3 个" }).click()
  await expect(section.getByRole("link")).toHaveCount(5)
  await section.getByRole("button", { name: "收起" }).click()
  await expect(section.getByRole("link")).toHaveCount(2)
  expect(failures).toEqual([])
})
