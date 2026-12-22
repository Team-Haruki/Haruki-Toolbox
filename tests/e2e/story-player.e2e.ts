import { expect, test, type Page } from "@playwright/test"

const LINES = 12
const talk = (body: string) => ({
  TalkCharacters: [], WindowDisplayName: "", Body: body, LipSync: 0, MotionChangeFrom: 0, Motions: [], Voices: [],
  Speed: 0, FontSize: 0, WhenFinishCloseWindow: 1, TargetValueScale: 0,
})
/** An episode of plain lines: no costumes, voices or pictures to load. */
const scenario = (line: string) => ({
  ScenarioId: "unit_01", AppearCharacters: [], FirstLayout: [], FirstBgm: "", FirstBackground: "", FirstCharacterLayoutMode: 0,
  Snippets: Array.from({ length: LINES }, (_, i) => ({ Index: i, Action: 1, ProgressBehavior: 1, ReferenceIndex: i, Delay: 0 })),
  TalkData: Array.from({ length: LINES }, (_, i) => talk(`${line} ${i + 1}`)),
  LayoutData: [], SoundData: [], SpecialEffectData: [], ScenarioSnippetCharacterLayoutModes: [],
})
const files: Record<string, unknown> = {
  unitStories: [{
    unit: "light_sound", chapters: [{
      chapterNo: 1, title: "Chapter", assetbundleName: "chapter",
      episodes: [1, 2].map((no) => ({ scenarioId: `unit_0${no}`, episodeNoLabel: `${no}`, title: `Episode ${no}`, assetbundleName: `unit_0${no}` })),
    }],
  }],
  gameCharacters: [{ id: 1, firstName: "星乃", givenName: "一歌", unit: "light_sound" }],
}

/** Answers every host from here; `scripts` collects the addresses the page runs code from. */
async function serve(page: Page, baseURL: string | undefined) {
  const scripts: string[] = []
  const hashes = Object.fromEntries(Object.keys(files).map((name, index) => [index.toString(16).padStart(2, "0").repeat(32), name]))
  await page.addInitScript(() => localStorage.setItem("settings", JSON.stringify({ locale: "zh-CN" })))
  await page.route("**/*", (route) => {
    const request = route.request()
    const url = new URL(request.url())
    if (request.resourceType() === "script" && url.origin !== baseURL) scripts.push(request.url())
    // the real Cubism Core takes a download; an episode without characters never uses it
    if (url.pathname.startsWith("/assets/live2dcubismcore-")) {
      scripts.push(url.pathname)
      return route.fulfill({ contentType: "text/javascript", body: "" })
    }
    if (url.origin === baseURL) return route.continue()
    const json = (body: unknown) =>
      route.fulfill({ contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(body) })
    if (url.pathname.endsWith("/current")) {
      return json({ dataVersion: "7.2.0", contentHash: "story", files: Object.entries(hashes).map(([sha256, name]) => ({ name: `${name}.json`, sha256 })) })
    }
    if (url.host === "sekai-api-cdn.haruki.seiunx.com") return json(files[hashes[url.pathname.split("/").at(-1) ?? ""] ?? ""] ?? [])
    if (url.pathname.endsWith("/story-player/index.json")) return json({ version: "1", models: {}, movies: {}, se: {} })
    const region = /^\/(jp|cn)-assets\/.*\/unit_0\d\.json$/.exec(url.pathname)?.[1]
    if (region) return json(scenario(region === "jp" ? "日本語" : "中文"))
    return route.fulfill({ status: 404, headers: { "access-control-allow-origin": "*" }, body: "" })
  })
  return scripts
}

/** Presses the start button where the browser wants a click before sound. */
async function begin(page: Page, first: string) {
  const start = page.locator(".pjsk-start")
  await expect(async () => {
    if (await start.isVisible()) await start.click()
    await expect(line(page)).toHaveText(first, { timeout: 500 })
  }).toPass({ timeout: 20_000 })
}
const line = (page: Page) => page.locator(".sp-line span")

test("another text language goes on from the line on screen", async ({ page, baseURL }) => {
  const scripts = await serve(page, baseURL)
  await page.goto("/story?scenario=unit_01")
  await begin(page, "中文 1")
  await page.locator(".sl-cell").nth(6).click()
  await expect(line(page)).toHaveText("中文 7")

  await page.getByRole("combobox").filter({ hasText: "跟随工具箱语言" }).click()
  await page.getByRole("option", { name: "日本語" }).click()
  await begin(page, "日本語 7")

  // the Cubism Core is code: it comes from the app, never from the asset host
  expect(scripts.length).toBeGreaterThan(0)
  expect(scripts.filter((url) => !url.startsWith("/assets/live2dcubismcore-") && !url.includes("googletagmanager"))).toEqual([])
})

test("another Toolbox language rebuilds the player at the same line", async ({ page, baseURL }) => {
  await serve(page, baseURL)
  await page.goto("/story?scenario=unit_01")
  await begin(page, "中文 1")
  await page.locator(".sl-cell").nth(4).click()
  await expect(line(page)).toHaveText("中文 5")

  await page.getByRole("button", { name: "设置" }).click()
  await page.getByRole("dialog").getByRole("combobox", { name: "语言" }).click()
  await page.getByRole("option", { name: "English" }).click()
  await page.keyboard.press("Escape")
  await begin(page, "日本語 5")
  await expect(page.locator(".story-player")).toHaveCount(1)
})

test("leaving while an episode loads leaves no player behind", async ({ page, baseURL }) => {
  await serve(page, baseURL)
  let release = () => {}
  const held = new Promise<void>((resolve) => (release = resolve))
  await page.route("**/jp-assets/**/unit_01.json", async (route) => {
    await held
    await route.fallback()
  })
  const errors: string[] = []
  page.on("pageerror", (error) => errors.push(error.message))
  await page.goto("/story?scenario=unit_01")
  await expect(page.locator(".story-player")).toHaveCount(1, { timeout: 20_000 })
  await page.getByRole("link", { name: "关于", exact: true }).click()
  await expect(page).toHaveURL(/\/about/)
  release()
  await page.waitForTimeout(500)
  await expect(page.locator(".story-player")).toHaveCount(0)
  expect(errors).toEqual([])
})
