import { expect, test } from "@playwright/test"

const PREFERENCES_KEY = "haruki:deck-recommend:preferences"

for (const viewport of [{ width: 1280, height: 900 }, { width: 390, height: 844 }]) {
  test(`search algorithms live in the expert sheet and default to XBB at ${viewport.width}px`, async ({ page }) => {
    await page.setViewportSize(viewport)
    await page.addInitScript(() => {
      sessionStorage.setItem("user", JSON.stringify({
        name: "Deck test", userId: "toolbox-test", gameAccountBindings: [],
        sessionToken: "test-token", tokenExpiration: 4_102_444_800,
      }))
      // Selections stored before XBB existed, seeded once so the reload below keeps what the page wrote.
      if (!sessionStorage.getItem("seeded")) {
        sessionStorage.setItem("seeded", "1")
        localStorage.setItem("haruki:deck-recommend:preferences", JSON.stringify({
          version: 3, algorithms: ["dfs_ga", "ga"], algorithmsAuto: false, executionMode: "parallel",
        }))
        localStorage.setItem("haruki:deck-recommend:saved-config", JSON.stringify({
          version: 1,
          config: { recommendMode: "event", selectedAlgorithms: ["dfs_ga", "ga", "rl"], algorithmSelectionMode: "manual" },
        }))
      }
    })
    await page.route("**/*", (route) =>
      new URL(route.request().url()).host === "127.0.0.1:4173" ? route.continue() : route.abort(),
    )
    await page.goto("/deck-recommend")

    const openExpert = page.getByRole("button", { name: "专家配置", exact: true })
    await expect(openExpert).toBeVisible()
    await expect(page.getByText("搜索算法", { exact: true })).toHaveCount(0)

    await openExpert.click()
    const sheet = page.getByRole("dialog", { name: "专家配置", exact: true })
    const chips = sheet.getByRole("group", { name: "搜索算法", exact: true })
    const chip = (name: string | RegExp) => chips.getByRole("button", { name })
    const selected = chips.locator("button[data-state=on]")
    await expect(chips.getByRole("button")).toHaveCount(5)
    await expect(selected).toHaveCount(1)
    await expect(chip(/^XBB/)).toHaveAttribute("data-state", "on")
    const executionMode = sheet.getByRole("combobox", { name: "执行方式", exact: true })
    await expect(executionMode).toBeDisabled()

    // The last algorithm cannot be switched off.
    await chip(/^XBB/).click()
    await expect(chip(/^XBB/)).toHaveAttribute("data-state", "on")

    await chip(/^DFS 精确/).click()
    await expect(selected).toHaveCount(2)
    await expect(executionMode).toBeEnabled()
    expect(await page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? "{}"), PREFERENCES_KEY)).toMatchObject({
      version: 4, algorithms: ["xbb", "dfs"], algorithmsAuto: false,
    })

    // A selection made now survives a reload; the old saved config still has no say.
    await page.reload()
    await openExpert.click()
    await expect(selected).toHaveCount(2)
    await expect(chip(/^XBB/)).toHaveAttribute("data-state", "on")
    await expect(chip(/^DFS 精确/)).toHaveAttribute("data-state", "on")

    // Bonus targets are solved by DFS only.
    await page.keyboard.press("Escape")
    await page.getByRole("tab", { name: "加成组卡", exact: true }).click()
    await openExpert.click()
    await expect(selected).toHaveCount(1)
    await expect(chip(/^DFS 精确/)).toHaveAttribute("data-state", "on")
    await expect(chip(/^XBB/)).toBeDisabled()
  })
}
