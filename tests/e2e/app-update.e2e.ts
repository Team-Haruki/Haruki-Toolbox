import {
  countDocumentLoads,
  hideForLong,
  mockBuildInfo,
  NEWER_BUILD,
  UPDATE_PROMPT,
  type BuildInfoPayload,
} from "./app-update"
import { leavePausedSong, player, playSong } from "./song"
import { expect, test } from "./test"

// The page-side update flow (src/pwa.ts) against a mocked /build-info.json.
// The e2e server is Vite dev, so there is no Service Worker here: these cover
// the build comparison, the prompt, the forced update and its reload guard.
// .env.e2e turns the build-info checks on outside production builds.

const UPDATE_ACTION = /^(更新应用|Update app)$/
const FORCED_TITLE = /^(当前版本已停止支持|This version is no longer supported)$/
const FORCED_WITH_INPUT = /一分钟后刷新|reloads in a minute/

test("a newer deployed build shows the prompt, and accepting it reloads", async ({ page }) => {
  await mockBuildInfo(page, () => NEWER_BUILD)
  const counter = countDocumentLoads(page)

  await page.goto("/")
  await expect(page.getByText(UPDATE_PROMPT)).toBeVisible()
  expect(counter.loads).toBe(1)

  await page.getByRole("button", { name: UPDATE_ACTION }).click()
  await expect.poll(() => counter.loads).toBe(2)
})

test("a build below minSupportedVersion reloads once, then the guard stops a loop", async ({ page }) => {
  // Every reload still sees the old build (as with a stale cache in front of
  // the site): exactly one forced reload, then the plain prompt.
  await mockBuildInfo(page, () => ({ ...NEWER_BUILD, minSupportedVersion: "99.0.0" }))
  const counter = countDocumentLoads(page)

  await page.goto("/")
  await expect.poll(() => counter.loads, { timeout: 15_000 }).toBe(2)
  await expect(page.getByText(UPDATE_PROMPT)).toBeVisible()
  await page.waitForTimeout(3000)
  expect(counter.loads).toBe(2)
})

test("a forced update gives a reader with unsaved input a grace period", async ({ page }) => {
  let deployed: BuildInfoPayload | null = null
  await mockBuildInfo(page, () => deployed)
  const counter = countDocumentLoads(page)

  await page.goto("/")
  await expect(page.getByRole("heading", { name: /^(Haruki 工具箱|Haruki Toolbox)$/ })).toBeVisible()

  // Any text field the reader typed into counts; this one stands in for a form.
  await page.evaluate(() => {
    const field = document.createElement("textarea")
    field.setAttribute("aria-label", "draft")
    document.body.append(field)
  })
  await page.getByLabel("draft").fill("half-written ticket")

  deployed = { ...NEWER_BUILD, minSupportedVersion: "99.0.0" }
  // Returning to the tab runs a check.
  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")))

  await expect(page.getByText(FORCED_TITLE)).toBeVisible()
  await expect(page.getByText(FORCED_WITH_INPUT)).toBeVisible()
  await page.waitForTimeout(3000)
  expect(counter.loads).toBe(1)
  await expect(page.getByLabel("draft")).toHaveValue("half-written ticket")
})

const HOME = /^(Haruki 工具箱|Haruki Toolbox)$/

test("a tab that is out of sight for long moves to the new build by itself", async ({ page }) => {
  await page.clock.install()
  let deployed: BuildInfoPayload | null = null
  await mockBuildInfo(page, () => deployed)
  const counter = countDocumentLoads(page)
  await page.goto("/")
  await expect(page.getByRole("heading", { name: HOME })).toBeVisible()

  deployed = NEWER_BUILD
  await hideForLong(page)
  await expect.poll(() => counter.loads).toBe(2)
})

test("a tab that is out of sight and plays music only offers the new build", async ({ page }) => {
  await page.clock.install()
  let deployed: BuildInfoPayload | null = null
  await mockBuildInfo(page, () => deployed)
  await leavePausedSong(page)
  const counter = countDocumentLoads(page)
  await page.goto("/")
  await expect(page.getByRole("heading", { name: HOME })).toBeVisible()
  await playSong(page)

  deployed = NEWER_BUILD
  await hideForLong(page)
  await expect(page.getByText(UPDATE_PROMPT)).toBeVisible()
  await expect(player(page)).toHaveAttribute("data-status", "playing")
  expect(counter.loads).toBe(1)
})

test("an unsupported build stops reloading after two attempts, however long the tab stays open", async ({ page }) => {
  await page.clock.install()
  await mockBuildInfo(page, () => ({ ...NEWER_BUILD, minSupportedVersion: "99.0.0" }))
  const counter = countDocumentLoads(page)
  await page.goto("/")
  await expect.poll(() => counter.loads, { timeout: 15_000 }).toBe(2)
  await expect(page.getByText(UPDATE_PROMPT)).toBeVisible()

  // The next poll may try once more, those after it must not.
  await page.clock.fastForward("11:00")
  await expect.poll(() => counter.loads, { timeout: 15_000 }).toBe(3)
  await expect(page.getByText(UPDATE_PROMPT)).toBeVisible()
  for (let poll = 0; poll < 2; poll += 1) {
    await page.clock.fastForward("11:00")
    await page.waitForTimeout(3000)
  }
  expect(counter.loads).toBe(3)
})
