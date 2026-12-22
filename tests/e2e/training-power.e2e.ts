import { expect, test } from "@playwright/test"
import { signIn } from "./session"

// After a game update the master data can name a unit, a character or an
// attribute this build has never heard of. The power page lists what the
// server's own tables describe and names the rest: a bonus never goes missing
// without a sign.

const files: Record<string, unknown> = {
  areaItems: [{ id: 1, areaId: 5, name: "Poster" }, { id: 2, areaId: 5, name: "Stage" }, { id: 3, areaId: 5, name: "Plant" }],
  areaItemLevels: [
    { areaItemId: 1, level: 1, targetUnit: "light_sound", targetCardAttr: "any", power1BonusRate: 5 },
    { areaItemId: 2, level: 1, targetUnit: "seventh_unit", targetCardAttr: "any", power1BonusRate: 7 },
    { areaItemId: 3, level: 1, targetUnit: "any", targetCardAttr: "sixth_attr", power1BonusRate: 9 },
  ],
  characterRanks: [{ characterId: 27, characterRank: 10, power1BonusRate: 1.5 }],
  gameCharacters: [
    { id: 1, firstName: "星乃", givenName: "一歌", unit: "light_sound" },
    { id: 27, firstName: "新", givenName: "人", unit: "seventh_unit" },
  ],
  mysekaiGates: [{ id: 1, unit: "light_sound" }, { id: 7, unit: "seventh_unit" }],
  mysekaiGateLevels: [
    { id: 1, mysekaiGateId: 1, level: 2, powerBonusRate: 1 },
    { id: 2, mysekaiGateId: 7, level: 3, powerBonusRate: 2 },
  ],
}

test("the power page lists a new character and unit and names a target it cannot place", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("settings", JSON.stringify({ locale: "zh-CN" })))
  const hashes = Object.fromEntries(
    Object.keys(files).map((name, index) => [index.toString(16).padStart(2, "0").repeat(32), name]),
  )
  await page.route("**/*", (route) => {
    const url = new URL(route.request().url())
    if (url.host === "127.0.0.1:4173") return route.continue()
    if (url.pathname.endsWith("/game-account/jp/123456/suite")) {
      return route.fulfill({
        contentType: "application/json",
        body: JSON.stringify({
          upload_time: 1_790_000_000,
          userAreas: [{ areaId: 5, areaItems: [1, 2, 3].map((areaItemId) => ({ areaItemId, level: 1 })) }],
          userCharacters: [{ characterId: 27, characterRank: 10 }],
          userMysekaiGates: [{ mysekaiGateId: 1, mysekaiGateLevel: 2 }, { mysekaiGateId: 7, mysekaiGateLevel: 3 }],
          userMysekaiFixtureGameCharacterPerformanceBonuses: [],
        }),
      })
    }
    if (url.host !== "sekai-api-cdn.haruki.seiunx.com") {
      return route.request().resourceType() === "image" ? route.fulfill({ status: 404 }) : route.abort()
    }
    const name = hashes[url.pathname.split("/").at(-1) ?? ""]
    const body = url.pathname.endsWith("/current")
      ? { dataVersion: "9.0.0.10", contentHash: "training-power", files: Object.entries(hashes).map(([sha256, key]) => ({ name: `${key}.json`, sha256 })) }
      : name ? files[name] : []
    return route.fulfill({ contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(body) })
  })
  await signIn(page, {
    name: "Power test",
    userId: "toolbox-test",
    gameAccountBindings: [{ server: "jp", userId: 123456, verified: true, isDefault: true }],
  })
  await page.goto("/training/power")

  const row = (section: string, name: string) => page.getByTestId(section).locator("[data-slot='training-bonus-table']")
    .getByText(name, { exact: true }).locator("..")
  await expect(row("power-characters", "新人")).toContainText("1.5%", { timeout: 30_000 })
  // Area item 5% + gate 1%, and 7% + 2%.
  await expect(row("power-units", "Leo/need")).toContainText("6.0%")
  await expect(row("power-units", "seventh_unit")).toContainText("9.0%")
  // The Virtual Singers take the highest owned gate, whatever its unit.
  await expect(row("power-units", "VIRTUAL SINGER")).toContainText("2.0%")
  await expect(page.getByTestId("power-shared")).toContainText("未识别的加成目标：sixth_attr")
  await expect(page.getByTestId("power-shared")).toContainText("9.0%")
})
