import type { Page } from "@playwright/test"

export type BuildInfoPayload = {
  version: string
  gitCommit: string
  buildTime: string
  minSupportedVersion?: string
}

export const NEWER_BUILD: BuildInfoPayload = {
  version: "99.0.0",
  gitCommit: "e2e0000000aa",
  buildTime: "2099-01-01T00:00:00.000Z",
  minSupportedVersion: "0.0.1",
}

export const UPDATE_PROMPT = /^(发现新版本|New version available)$/

/** Serves `payload()` as the deployed build-info.json (404 while it is null). */
export async function mockBuildInfo(page: Page, payload: () => BuildInfoPayload | null) {
  await page.route("**/build-info.json*", (route) => {
    const body = payload()
    return body
      ? route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(body) })
      : route.fulfill({ status: 404, body: "" })
  })
}

/** Counts document loads of the top frame. */
export function countDocumentLoads(page: Page) {
  const counter = { loads: 0 }
  page.on("request", (request) => {
    if (request.isNavigationRequest() && request.frame() === page.mainFrame()) {
      counter.loads += 1
    }
  })
  return counter
}

/** Puts the tab out of sight for longer than a silent update waits. Needs `page.clock.install()`. */
export async function hideForLong(page: Page) {
  await page.evaluate(() => {
    Object.defineProperty(document, "visibilityState", { configurable: true, get: () => "hidden" })
    document.dispatchEvent(new Event("visibilitychange"))
  })
  await page.clock.fastForward("21:00")
}

/** Whether something on the page keeps a silent update away. The dev server hands out the module the app uses. */
export function isUpdateHeld(page: Page) {
  return page.evaluate<boolean>(`import("/src/lib/app-update-hold.ts").then((hold) => hold.isAppUpdateHeld())`)
}
