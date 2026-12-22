import { expect, test, type Page } from "@playwright/test"
import { signIn } from "./session"

const HOUR = 3_600_000
const START = Date.parse("2026-10-20T06:00:00Z")

/** One event with a chapter each for the characters 5 and 6, and a saved form that names the second. */
async function openWithSavedCharacter(page: Page) {
  await page.clock.setFixedTime(new Date(START + 5 * HOUR))
  await page.addInitScript(() => {
    localStorage.setItem("haruki:deck-recommend:saved-config", JSON.stringify({
      version: 2,
      config: { dataRegion: "jp", recommendMode: "event", selectedEventId: "221", selectedCharacterId: "6" },
    }))
  })

  const files: Record<string, unknown> = {
    events: [{ id: 221, eventType: "world_bloom", name: "Bloom event", startAt: START, aggregateAt: START + 100 * HOUR, closedAt: START + 120 * HOUR }],
    worldBlooms: [5, 6].map((gameCharacterId, index) => ({
      id: index + 1, eventId: 221, gameCharacterId, chapterNo: index + 1, worldBloomChapterType: "game_character",
      chapterStartAt: START + index * 50 * HOUR, chapterEndAt: START + (index + 1) * 50 * HOUR, aggregateAt: START + (index + 1) * 50 * HOUR,
    })),
    gameCharacters: [5, 6].map((id) => ({ id, unit: "idol", firstName: "Character", givenName: String(id) })),
  }
  const hashes = Object.fromEntries(Object.keys(files).map((name, index) => [String(index + 1).repeat(64), name]))
  await page.route("**/*", (route) => {
    const url = new URL(route.request().url())
    if (url.host === "127.0.0.1:4173") return route.continue()
    if (url.host !== "sekai-api-cdn.haruki.seiunx.com") return route.abort()
    const name = hashes[url.pathname.split("/").at(-1) ?? ""]
    const body = url.pathname.endsWith("/current")
      ? { dataVersion: "7.1.0.12", contentHash: "world-bloom", files: Object.entries(hashes).map(([sha256, key]) => ({ name: `${key}.json`, sha256 })) }
      : name ? files[name] : []
    return route.fulfill({ contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(body) })
  })
  await signIn(page, { name: "Deck test", userId: "toolbox-test", gameAccountBindings: [] })
  await page.goto("/deck-recommend")
  await expect(page.getByRole("button", { name: /Bloom event/ })).toBeVisible({ timeout: 20_000 })
}

const character = (page: Page) => page.getByTestId("deck-config").getByRole("combobox").filter({ hasText: /Character/ })

test("a saved World Bloom chapter is still selected when the form opens", async ({ page }) => {
  await openWithSavedCharacter(page)
  // The first chapter is running, so it is what an untouched form would take.
  await expect(character(page)).toContainText(/Character\s*6/)
  await character(page).click()
  await expect(page.getByRole("option")).toHaveCount(2)
})
