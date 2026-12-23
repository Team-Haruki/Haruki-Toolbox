import { leavePausedSong, player } from "./song"
import { expect, test } from "./test"

const files: Record<string, unknown> = {
  musics: ["Plain", "Plus", "Higher"].map((title, i) => ({
    id: i + 1, title, publishedAt: 1_700_000_000_000 + i, assetbundleName: `jacket_s_00${i + 1}`,
  })),
  musicDifficulties: [
    { id: 1, musicId: 1, musicDifficulty: "master", playLevel: 29, totalNoteCount: 900 },
    { id: 2, musicId: 2, musicDifficulty: "master", playLevel: 29, isPlus: true, totalNoteCount: 1000 },
    { id: 3, musicId: 2, musicDifficulty: "append", playLevel: 32, isPlus: true, totalNoteCount: 1500 },
    { id: 4, musicId: 3, musicDifficulty: "master", playLevel: 30, isPlus: false, totalNoteCount: 1100 },
  ],
  musicVocals: [1, 2, 3].map((id) => ({
    id, musicId: id, musicVocalType: "sekai", caption: "SEKAI", assetbundleName: `000${id}_01`, characters: [],
  })),
}

/** Master files the CDN refuses (403: not repeated by the worker); cleared to let a retry through. */
const unavailable = new Set<string>()

test.beforeEach(async ({ page, baseURL }) => {
  unavailable.clear()
  await page.addInitScript(() => localStorage.setItem("settings", JSON.stringify({ locale: "zh-CN" })))
  const hashes = Object.fromEntries(
    Object.keys(files).map((name, index) => [index.toString(16).padStart(2, "0").repeat(32), name]),
  )
  await page.route("**/*", (route) => {
    const url = new URL(route.request().url())
    if (url.origin === baseURL) return route.continue()
    if (url.host !== "sekai-api-cdn.haruki.seiunx.com") return route.abort()
    const name = hashes[url.pathname.split("/").at(-1) ?? ""]
    if (unavailable.has(name)) return route.fulfill({ status: 403, headers: { "access-control-allow-origin": "*" }, body: "" })
    const body = url.pathname.endsWith("/current")
      ? { dataVersion: "7.2.0", contentHash: "levels", files: Object.entries(hashes).map(([sha256, key]) => ({ name: `${key}.json`, sha256 })) }
      : name ? files[name] : []
    return route.fulfill({ contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(body) })
  })
})

test("the catalog level slider, shared URL and detail agree on a plus chart", async ({ page }) => {
  await page.goto("/music?region=jp&diff=master&sort=level&dir=asc")
  const pills = page.locator('[data-slot="music-difficulty-pills"]')
  await expect(pills).toHaveCount(3, { timeout: 20_000 })
  await expect(pills.nth(0)).toHaveText("29")
  await expect(pills.nth(1).locator("span")).toHaveText(["29+", "32+"])
  await expect(pills.nth(2)).toHaveText("30")

  await page.getByRole("button", { name: /^(筛选|Filters)/ }).first().click()
  const slider = page.getByRole("slider")
  await slider.first().press("ArrowRight")
  await expect(slider.first()).toHaveAttribute("aria-valuetext", "29+")
  await slider.last().press("ArrowLeft")
  await slider.last().press("ArrowLeft")
  await expect(slider.last()).toHaveAttribute("aria-valuetext", "29+")
  await expect(pills).toHaveCount(1)
  await expect(page).toHaveURL(/lvmin=29%2B/)
  await expect(page).toHaveURL(/lvmax=29%2B/)
  await page.reload()
  await expect(pills).toHaveCount(1)
  await expect(pills.first()).toContainText("29+")
  await page.getByRole("link", { name: "Plus", exact: true }).click()
  const detail = page.getByTestId("music-detail-difficulties")
  await expect(detail).toContainText("29+")
  await expect(detail).toContainText("32+")
})

test("the song list shows the small jackets, the song page the full one", async ({ page }) => {
  const pixel = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64")
  const asked: string[] = []
  await page.route(/\/jp-assets\/startapp\/.*jacket_s_00\d\.png/, (route) => {
    const path = new URL(route.request().url()).pathname
    asked.push(path)
    const missing = path.endsWith("/thumbnail/music_jacket/jacket_s_002.png")
    return route.fulfill({ status: missing ? 404 : 200, contentType: "image/png", headers: { "access-control-allow-origin": "*" }, body: missing ? "" : pixel })
  })
  await page.goto("/music?region=jp")
  const jacket = (name: string) => page.getByRole("img", { name, exact: true })
  await expect(jacket("Plain")).toHaveAttribute("src", /\/thumbnail\/music_jacket\/jacket_s_001\.png$/, { timeout: 20_000 })
  await expect(jacket("Plus")).toHaveAttribute("src", /\/music\/jacket\/jacket_s_002\/jacket_s_002\.png$/)
  expect(asked.filter((path) => path.includes("/music/jacket/") && !path.includes("jacket_s_002"))).toEqual([])
  const plus = asked.filter((path) => path.includes("jacket_s_002"))
  expect(plus[0]).toMatch(/\/thumbnail\/music_jacket\/jacket_s_002\.png$/)
  expect(plus.at(-1)).toMatch(/\/music\/jacket\/jacket_s_002\/jacket_s_002\.png$/)

  await page.getByRole("link", { name: "Plain", exact: true }).click()
  await expect(page.getByTestId("music-detail-jacket").getByRole("img")).toHaveAttribute("src", /\/music\/jacket\/jacket_s_001\/jacket_s_001\.png$/)
})

test("the song picker accepts both forms of plus in its level range", async ({ page }) => {
  await page.goto("/pt-calculator")
  await page.getByRole("button", { name: "请选择歌曲" }).click()
  const dialog = page.getByRole("dialog", { name: "选择歌曲" })
  await expect(dialog.getByTitle("Plain")).toBeVisible()
  await dialog.getByRole("button", { name: /^筛选/ }).click()
  await dialog.getByLabel("最低", { exact: true }).fill("29＋")
  await dialog.getByLabel("最高", { exact: true }).fill("29+")
  await expect(dialog.getByTitle("Plain")).toHaveCount(0)
  await expect(dialog.getByTitle("Higher")).toHaveCount(0)
  await expect(dialog.getByTitle("Plus")).toBeVisible()
  await expect(dialog.getByTitle("MASTER", { exact: true })).toHaveText("29+")
  await dialog.getByTitle("Plus").click()
  await expect(page.getByRole("button", { name: /Plus.*#2/ })).toBeVisible()
})

test("moving a single thumb preserves the other explicit bound from a shared URL", async ({ page }) => {
  await page.goto("/music?region=jp&diff=master&lvmin=28%2B&lvmax=33%2B")
  await expect(page.locator('[data-slot="music-difficulty-pills"]')).toHaveCount(3, { timeout: 20_000 })
  await page.getByRole("button", { name: /^(筛选|Filters)/ }).first().click()
  const slider = page.getByRole("slider")
  await slider.first().press("ArrowRight")
  await expect(page).toHaveURL(/lvmin=29(?:&|$)/)
  await expect(page).toHaveURL(/lvmax=33%2B/)
  await slider.last().press("ArrowLeft")
  await expect(page).toHaveURL(/lvmax=32%2B/)
  await expect(page).toHaveURL(/lvmin=29(?:&|$)/)
  await slider.last().press("ArrowLeft")
  await slider.last().press("ArrowLeft")
  await slider.last().press("ArrowLeft")
  await expect(page).toHaveURL(/lvmax=29(?:&|$)/)
  await expect(page).toHaveURL(/lvmin=29(?:&|$)/)
})

test("the song picker says its songs did not load and retries", async ({ page }) => {
  unavailable.add("musics")
  await page.goto("/pt-calculator")
  const failure = page.locator('[data-slot="catalog-inline-error"]')
  await expect(failure).toContainText("歌曲数据加载失败", { timeout: 20_000 })

  unavailable.clear()
  await failure.getByRole("button", { name: "重试" }).click()
  await expect(failure).toHaveCount(0)
  await page.getByRole("button", { name: "请选择歌曲" }).click()
  await expect(page.getByRole("dialog", { name: "选择歌曲" }).getByTitle("Plain")).toBeVisible()
})

test("the play queue waits on a song whose data did not load instead of skipping it", async ({ page }) => {
  unavailable.add("musicVocals")
  await page.addInitScript(() => sessionStorage.setItem("haruki-toolbox:music-player:queue", JSON.stringify({
    v: 1, items: [["jp", 1, 0], ["jp", 2, 0], ["jp", 3, 0]], index: 0, repeat: "off",
  })))
  await page.goto("/pt-calculator")
  const toast = page.locator("[data-sonner-toast]").filter({ hasText: "歌曲数据加载失败" })
  await expect(toast).toBeVisible({ timeout: 20_000 })

  unavailable.clear()
  await toast.getByRole("button", { name: "重试" }).click()
  await expect(page.getByTestId("global-music-player-title")).toContainText("Plain")
})

test("a queue panel that does not load leaves the player bar alone", async ({ page, pageErrors }) => {
  await leavePausedSong(page)
  await page.route(/MusicPlayerPanel\.vue/, (route) => route.abort())
  await page.goto("/about")
  await page.getByTestId("global-music-player-queue").click()

  await expect(page.getByRole("alert")).toContainText("部分页面内容加载失败")
  await expect(player(page).getByRole("button", { name: "播放", exact: true })).toBeVisible()
  expect(pageErrors.splice(0)).toEqual([expect.stringContaining("play queue could not be shown")])
})
