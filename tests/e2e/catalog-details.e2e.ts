import { expect, test, type Page } from "@playwright/test"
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

/** Only the master data answers; every other file of it is empty. */
async function openCatalogPage(page: Page, path: string) {
  const failures: string[] = []
  page.on("pageerror", (error) => failures.push(error.message))
  const files = masterFiles()
  const names = Object.keys(files)
  const hashes = names.map((_name, index) => String(index + 1).repeat(64))
  await page.route("**/*", (route) => {
    const url = new URL(route.request().url())
    if (url.host === "127.0.0.1:4173") return route.continue()
    if (url.host !== "sekai-api-cdn.haruki.seiunx.com") {
      return route.request().resourceType() === "image" ? route.fulfill({ status: 404 }) : route.abort()
    }
    const name = names[hashes.indexOf(url.pathname.split("/").at(-1) ?? "")]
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
