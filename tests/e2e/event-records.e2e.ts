import { expect, test, type Page } from "./test"
import { press, scrollTo, topOf } from "./scroll"
import { signIn } from "./session"

const NOW = Date.parse("2026-10-22T08:00:00Z")
const DAY = 86_400_000
const EVENTS = Array.from({ length: 24 }, (_, index) => ({
  id: index + 1,
  eventType: index % 2 === 0 ? "marathon" : "cheerful_carnival",
  name: `Event ${index + 1}`,
  assetbundleName: `event_${index + 1}`,
  startAt: NOW - (300 - index * 10) * DAY,
  aggregateAt: NOW - (292 - index * 10) * DAY,
  closedAt: NOW - (290 - index * 10) * DAY,
}))

async function openRecords(page: Page) {
  await page.clock.setFixedTime(new Date(NOW))
  await page.addInitScript(() => {
    localStorage.setItem("settings", JSON.stringify({ locale: "zh-CN" }))
  })
  const hash = "1".repeat(64)
  await page.route("**/*", (route) => {
    const url = new URL(route.request().url())
    if (url.host === "127.0.0.1:4173") return route.continue()
    if (url.pathname.endsWith("/game-account/jp/123456/suite")) {
      return route.fulfill({
        contentType: "application/json",
        body: JSON.stringify({
          upload_time: Math.floor(NOW / 1000),
          userEvents: EVENTS.map((event) => ({ eventId: event.id, eventPoint: event.id * 1_000, rank: 10_000 - event.id })),
        }),
      })
    }
    if (url.host !== "sekai-api-cdn.haruki.seiunx.com") {
      return route.request().resourceType() === "image" ? route.fulfill({ status: 404 }) : route.abort()
    }
    const body = url.pathname.endsWith("/current")
      ? { dataVersion: "7.1.0.12", contentHash: "event-records", files: [{ name: "events.json", sha256: hash }] }
      : url.pathname.endsWith(hash) ? EVENTS : []
    return route.fulfill({ contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(body) })
  })
  await signIn(page, {
    name: "Event records test",
    userId: "toolbox-test",
    gameAccountBindings: [{ server: "jp", userId: 123456, verified: true, isDefault: true }],
  })
  await page.goto("/events/records")
  await expect(page.getByTestId("event-records-list")).toBeVisible({ timeout: 30_000 })
}

test.describe("on a phone", () => {
  test.use({ viewport: { width: 390, height: 664 } })

  test("the order is changed where the reader is", async ({ page }) => {
    await openRecords(page)
    const list = page.getByTestId("event-records-list")
    await expect(list.getByRole("link").first()).toContainText("Event 24")

    const order = page.getByRole("group", { name: "排序" }).getByRole("button", { name: "活动 PT" })
    await scrollTo(page, order, 200)
    await press(page, order)
    await expect(page).toHaveURL(/[?&]sort=/)
    expect(Math.abs(await topOf(page, order) - 200)).toBeLessThan(2)
  })
})
