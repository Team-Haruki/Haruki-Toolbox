import type { Page } from "@playwright/test"

/** What `GET /api/user/me` answers with; the app takes a field that is left out as empty. */
export interface SignedInAccount {
  userId: string
  name?: string
  role?: "user" | "admin" | "super_admin"
  [field: string]: unknown
}

const CURRENT_USER = /\/api\/user\/me$/
const WHOAMI = /\/sessions\/whoami$/

/**
 * Signs the page in: the backend names `account` as the current user. Call it
 * after a spec's own catch-all `page.route("**\/*")`, as Playwright asks the
 * route that was registered last first.
 */
export async function signIn(page: Page, account: SignedInAccount) {
  await page.route(CURRENT_USER, (route) => route.fulfill({
    status: 200,
    contentType: "application/json",
    body: JSON.stringify({ status: 200, message: "ok", updatedData: account }),
  }))
}

/** A visitor nobody knows. Without it both services are down, which the app does not take for signed out. */
export async function visitSignedOut(page: Page) {
  await page.route(CURRENT_USER, (route) => route.fulfill({
    status: 401,
    contentType: "application/json",
    body: JSON.stringify({ status: 401, message: "unauthorized" }),
  }))
  await page.route(WHOAMI, (route) => route.fulfill({
    status: 401,
    contentType: "application/json",
    body: JSON.stringify({ error: { code: 401, status: "Unauthorized", message: "No valid session credentials found in the request." } }),
  }))
}
