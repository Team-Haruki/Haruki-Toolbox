import { expect, test, type Page } from "./test"

const LINES = 12
const talk = (body: string) => ({
  TalkCharacters: [], WindowDisplayName: "", Body: body, LipSync: 0, MotionChangeFrom: 0, Motions: [], Voices: [],
  Speed: 0, FontSize: 0, WhenFinishCloseWindow: 1, TargetValueScale: 0,
})
interface Extras { costume?: string; voice?: string }
/**
 * An episode of plain lines: no costumes, voices or pictures to load. As in most of the game's lines,
 * a motion with a delay follows each and starts beside it, before the line is over.
 */
const scenario = (line: string, { costume, voice }: Extras = {}) => ({
  ScenarioId: "working title",
  AppearCharacters: costume ? [{ Character2dId: 1, CostumeType: costume }] : [],
  FirstLayout: costume ? [{ PositionSide: 4, Character2dId: 1, CostumeType: costume, MotionName: "", FacialName: "", OffsetX: 0 }] : [],
  FirstBgm: "", FirstBackground: "", FirstCharacterLayoutMode: 0,
  Snippets: Array.from({ length: LINES }, (_, i) => [
    { Index: 2 * i, Action: 1, ProgressBehavior: 1, ReferenceIndex: i, Delay: 0 },
    { Index: 2 * i + 1, Action: 4, ProgressBehavior: 0, ReferenceIndex: 0, Delay: 1.5 },
  ]).flat(),
  TalkData: Array.from({ length: LINES }, (_, i) => ({ ...talk(`${line} ${i + 1}`), Voices: voice && i === 0 ? [{ Character2dId: 1, VoiceId: voice, Volume: 1 }] : [] })),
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
async function serve(page: Page, baseURL: string | undefined, extras?: Extras) {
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
    if (region) return json(scenario(region === "jp" ? "日本語" : "中文", extras))
    return route.fulfill({ status: 404, headers: { "access-control-allow-origin": "*" }, body: "" })
  })
  return scripts
}

/** Presses the start button where the browser wants a click before sound, then waits for the line `first` in the talk window. */
async function begin(page: Page, first: string) {
  const start = page.locator(".pjsk-start")
  await expect(async () => {
    if (await start.isVisible()) await start.click()
    await expect(line(page)).toHaveText(first, { timeout: 500 })
  }).toPass({ timeout: 20_000 })
  await expect(talkWindow(page)).toHaveText(first)
}
const line = (page: Page) => page.locator(".sp-line span")
const talkWindow = (page: Page) => page.locator(".pjsk-dialogue:not(.hidden) .pjsk-dlg-body")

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

test("a jump goes on without a character whose costume cannot be loaded", async ({ page, baseURL }) => {
  await serve(page, baseURL, { costume: "nowhere" })
  await page.goto("/story?scenario=unit_01")
  await begin(page, "中文 1")
  await page.locator(".sl-cell").nth(6).click()
  await expect(talkWindow(page)).toHaveText("中文 7")
})

test("voices are looked for under the episode's name, not the one inside its file", async ({ page, baseURL }) => {
  await serve(page, baseURL, { voice: "voice_01" })
  const voices: string[] = []
  page.on("request", (request) => { if (request.url().endsWith("/voice_01.mp3")) voices.push(new URL(request.url()).pathname) })
  await page.goto("/story?scenario=unit_01")
  await begin(page, "中文 1")
  await expect.poll(() => voices).toContain("/jp-assets/ondemand/sound/scenario/voice/unit_01/voice_01.mp3")
  expect(voices.filter((path) => !path.includes("/unit_01/"))).toEqual([])
})

test("continuing a remembered episode shows the line that was on screen", async ({ page, baseURL }) => {
  await serve(page, baseURL)
  // saved while line 7 was read: its motion had started as well
  await page.addInitScript(() => localStorage.setItem("story-player:resume", JSON.stringify({ sid: "unit_01", index: 13, at: Date.now() })))
  await page.goto("/story")
  await page.getByRole("button", { name: "继续播放" }).click()
  await begin(page, "中文 7")
})

test("a text language that fails once is tried again before the episode starts", async ({ page, baseURL }) => {
  await serve(page, baseURL)
  // the global host has no other host to turn to
  await page.addInitScript(() => localStorage.setItem("settings", JSON.stringify({
    locale: "zh-CN", preferredAssetEndpoint: "global", assetEndpointManuallySelected: true,
  })))
  let asked = 0
  await page.route("**/cn-assets/**/unit_01.json", (route) => (++asked === 1 ? route.abort() : route.fallback()))
  await page.goto("/story?scenario=unit_01")
  await begin(page, "中文 1")
  expect(asked).toBe(2)
  await expect(page.getByTestId("story-text-failure")).toHaveCount(0)
})

test("an episode without its text says so, and a retry goes on from the same line", async ({ page, baseURL }) => {
  await serve(page, baseURL)
  let down = true
  await page.route("**/cn-assets/**/unit_01.json", (route) => (down ? route.abort() : route.fallback()))
  await page.goto("/story?scenario=unit_01")
  await begin(page, "日本語 1")
  await page.locator(".sl-cell").nth(4).click()
  await expect(line(page)).toHaveText("日本語 5")
  const notice = page.getByTestId("story-text-failure")
  await expect(notice).toContainText("简体中文文本加载失败，已改为显示日本語")

  down = false
  await notice.getByRole("button", { name: "重试" }).click()
  await begin(page, "中文 5")
  await expect(notice).toHaveCount(0)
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
