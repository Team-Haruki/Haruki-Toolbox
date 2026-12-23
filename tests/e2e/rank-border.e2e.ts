import { expect, test, type Page, type Route, type WebSocketRoute } from "./test"
import { press, scrollTo, topOf } from "./scroll"
import { signIn, visitSignedOut, type SignedInAccount } from "./session"

const APP_HOST = "127.0.0.1:4173"
const TRACKER_HOST = "127.0.0.1:9"
const HOUR = 3_600

type Seat = { rank: number; userId: string; name: string; score: number }

const ACCOUNT: SignedInAccount = {
  userId: "toolbox-test",
  name: "Rank test",
  gameAccountBindings: [{ server: "en", userId: "7000000000000000001", verified: true, isDefault: true }],
}

/** Two events per server; the running one is `180`. */
function masterFile(region: string, name: string): unknown {
  if (name !== "events") return []
  const now = Date.now()
  const event = (id: number, startsIn: number, endsIn: number) => ({
    id,
    eventType: "marathon",
    name: `Event ${id} ${region}`,
    startAt: now + startsIn * HOUR * 1000,
    aggregateAt: now + endsIn * HOUR * 1000,
    closedAt: now + endsIn * HOUR * 1000,
  })
  return [event(179, -400, -200), event(180, -100, 100)]
}

/**
 * The tracker, the master data and nothing else. `board` is what the tracker
 * answers for every event; the names carry server and event, so a wrong board
 * is seen at once.
 */
async function openWithTracker(page: Page) {
  const board: Seat[] = [
    { rank: 1, userId: "ann", name: "Ann", score: 9_000_000 },
    { rank: 2, userId: "bea", name: "Bea", score: 8_000_000 },
  ]
  const requests: string[] = []
  const held = new Map<string, Route[]>()
  const files = ["events", "worldBlooms", "gameCharacters"]
  const hashes = files.map((_name, index) => String(index + 1).repeat(64))

  function answer(url: URL): unknown {
    const [, server = "", event = ""] = /\/events\/(\w+)\/(\d+)\//.exec(url.pathname) ?? []
    const timestamp = Math.floor(Date.now() / 1000)
    const item = (seat: Seat) => ({
      rankData: { rank: seat.rank, userId: seat.userId, score: seat.score, timestamp },
      userData: { userId: seat.userId, name: `${seat.name} ${server} ${event}` },
    })
    const trace = (seat: Seat) => [4, 3, 2, 1, 0].map((hours) => ({
      rank: seat.rank,
      userId: seat.userId,
      score: seat.score - hours * 100_000,
      timestamp: timestamp - hours * HOUR,
    }))
    const user = board.find((seat) => url.pathname.endsWith(`/details/user/${seat.userId}`))
    if (user) return { current: item(user), next: item(board[1]!), playerTrace: url.searchParams.has("cursor") ? [] : trace(user) }
    if (url.pathname.endsWith("/top100")) return { topRankings: board.map(item), meta: { fetchedAt: timestamp } }
    if (url.pathname.endsWith("/borders")) return { borderLines: [{ rank: 100, score: 900_000, timestamp }, { rank: 200, score: 500_000, timestamp }] }
    if (url.pathname.endsWith("/status")) return { status: { status: 0, timestamp } }
    return {}
  }
  const reply = (route: Route) => route.fulfill({
    contentType: "application/json",
    headers: { "access-control-allow-origin": "*" },
    body: JSON.stringify(answer(new URL(route.request().url()))),
  })

  await page.addInitScript(() => {
    localStorage.setItem("settings", JSON.stringify({ locale: "zh-CN", theme: "light" }))
  })
  await page.route("**/*", (route) => {
    const url = new URL(route.request().url())
    if (url.host === APP_HOST) return route.continue()
    if (url.host === "sekai-api-cdn.haruki.seiunx.com") {
      const region = url.pathname.split("/")[3] ?? ""
      const name = files[hashes.indexOf(url.pathname.split("/").at(-1) ?? "")]
      return route.fulfill({
        contentType: "application/json",
        headers: { "access-control-allow-origin": "*" },
        body: JSON.stringify(url.pathname.endsWith("/current")
          ? { dataVersion: "1.0.0", contentHash: `rank-${region}`, files: files.map((file, index) => ({ name: `${file}.json`, sha256: hashes[index] })) }
          : masterFile(region, name ?? "")),
      })
    }
    if (url.host !== TRACKER_HOST || !url.pathname.startsWith("/api/v2/web/")) {
      return route.request().resourceType() === "image" ? route.fulfill({ status: 404 }) : route.abort()
    }
    requests.push(url.pathname)
    const hold = [...held.keys()].find((part) => url.pathname.includes(part))
    if (hold) {
      held.get(hold)!.push(route)
      return
    }
    return reply(route)
  })

  return {
    board,
    count: (part: string) => requests.filter((path) => path.includes(part)).length,
    all: () => requests.length,
    /** Requests with this in their path wait until `release`. */
    hold: (part: string) => held.set(part, []),
    async release(part: string) {
      const routes = held.get(part) ?? []
      held.delete(part)
      // The page has given up on some of them, which is the point of the test.
      await Promise.all(routes.map((route) => reply(route).catch(() => {})))
    },
  }
}

const row = (page: Page, rank: number) => page.getByTestId("rank-leaderboard").locator(`[data-rank-border-row="${rank}"]`)
const status = (page: Page) => page.getByRole("main").getByRole("status").first()

async function pickEvent(page: Page, name: string) {
  await page.locator("#rank-toolbar-event").click()
  await page.getByRole("option", { name }).click()
}

test("a visitor sees the running event, and it goes on being read until they leave", async ({ page }) => {
  await page.clock.install()
  const tracker = await openWithTracker(page)
  await visitSignedOut(page)
  await page.goto("/rank-border")

  await expect(row(page, 1)).toContainText("Ann jp 180", { timeout: 30_000 })
  await expect(row(page, 1)).toContainText("9,000,000")
  await expect(page.getByTestId("rank-border-lines")).toContainText("T200")
  await expect(status(page)).toHaveText("定时刷新中，登录后可实时推送")

  tracker.board[0]!.score = 9_100_000
  await page.clock.fastForward(30_000)
  await expect(row(page, 1)).toContainText("9,100,000")

  // Away while a read is under way: it must not start the next one.
  tracker.hold("/top100")
  const before = tracker.count("/top100")
  await page.clock.fastForward(30_000)
  const seen = before + 1
  await expect.poll(() => tracker.count("/top100")).toBe(seen)
  await page.locator('a[href="/"]').first().click()
  await expect(page).toHaveURL(`http://${APP_HOST}/`)
  await tracker.release("/top100")
  const left = tracker.all()
  await page.clock.fastForward(120_000)
  await page.clock.fastForward(120_000)
  expect(tracker.count("/top100")).toBe(seen)
  expect(tracker.all()).toBe(left)
})

test("another event picked during a read never shows the first one", async ({ page }) => {
  const tracker = await openWithTracker(page)
  await visitSignedOut(page)
  tracker.hold("/jp/180/")
  await page.goto("/rank-border")
  await expect.poll(() => tracker.count("/jp/180/"), { timeout: 30_000 }).toBeGreaterThan(0)
  // An answer on its way is not an event without standings.
  await expect(page.getByTestId("rank-border-lines")).toBeVisible()
  await expect(page.getByText("还没有采集到榜线数据")).toHaveCount(0)

  await pickEvent(page, "Event 179 jp")
  await tracker.release("/jp/180/")
  await expect(row(page, 1)).toContainText("Ann jp 179")
  await expect(page.getByTestId("rank-leaderboard")).not.toContainText("jp 180")

  // The event picked by hand is still there after a look at a player.
  await row(page, 1).getByRole("button").first().click()
  await row(page, 1).getByRole("button", { name: "完整详情" }).click()
  await expect(page).toHaveURL(/\/rank-border\/detail\?.*event=179/)
  await page.goBack()
  await expect(row(page, 1)).toContainText("Ann jp 179")
})

test("a first visit opens before the account is known and then moves to its server", async ({ page }) => {
  await openWithTracker(page)
  let answerAccount = () => {}
  const known = new Promise<void>((resolve) => { answerAccount = resolve })
  await page.route(/\/api\/user\/me$|\/sessions\/whoami$/, async (route) => {
    await known
    await route.fallback()
  })
  await page.goto("/rank-border")

  // A slow session holds nothing back, and the server shown by then is not taken for a choice.
  await expect(row(page, 1)).toContainText("Ann jp 180", { timeout: 30_000 })
  const savedRegion = () => page.evaluate(() => {
    const saved = Object.entries(localStorage).find(([key]) => key.includes("rank-border"))?.[1]
    return saved ? (JSON.parse(saved) as { region?: string }).region ?? null : null
  })
  expect(await savedRegion()).toBeNull()

  await signIn(page, ACCOUNT)
  answerAccount()
  await expect(row(page, 1)).toContainText("Ann en 180", { timeout: 15_000 })
  await expect.poll(savedRegion).toBe("en")
})

test("a signed-in person is served by the socket, from subscribing to giving it back", async ({ page }) => {
  await page.clock.install()
  const tracker = await openWithTracker(page)
  await signIn(page, ACCOUNT)
  await page.route(/\/ws-ticket$/, (route) => route.fulfill({
    contentType: "application/json",
    headers: { "access-control-allow-origin": `http://${APP_HOST}`, "access-control-allow-credentials": "true" },
    body: JSON.stringify({ ticket: "ticket-1" }),
  }))
  const controls: string[] = []
  const sockets: WebSocketRoute[] = []
  await page.routeWebSocket((url) => url.host === TRACKER_HOST, (socket) => {
    sockets.push(socket)
    socket.onMessage((data) => {
      const message = JSON.parse(String(data)) as { id: string; type: string; server: string; eventId: number }
      // A quiet socket is asked for a sign of life now and then.
      if (message.type !== "ping") controls.push(`${message.type} ${message.server} ${message.eventId}`)
      socket.send(JSON.stringify({ id: message.id, ok: true, data: { total: 3, topic: 2 } }))
    })
  })
  await page.goto("/rank-border")

  await expect(row(page, 1)).toContainText("Ann en 180", { timeout: 30_000 })
  await expect(status(page)).toHaveText("实时推送已连接")
  expect(controls).toEqual(["subscribe en 180"])

  // No polling next to the socket.
  const seen = tracker.count("/top100")
  await page.clock.fastForward(60_000)
  expect(tracker.count("/top100")).toBe(seen)

  tracker.board[0]!.score = 9_200_000
  sockets[0]!.send(JSON.stringify({ type: "updated", server: "en", eventId: 180, timestamp: Math.floor(Date.now() / 1000), version: 7 }))
  await expect(row(page, 1)).toContainText("9,200,000")

  await page.locator('a[href="/"]').first().click()
  await expect.poll(() => controls).toEqual(["subscribe en 180", "unsubscribe en 180"])
  const left = tracker.all()
  await page.clock.fastForward(120_000)
  expect(tracker.all()).toBe(left)
  expect(sockets).toHaveLength(1)
})

test("the page of a player shows where they stand, and stops with the visit", async ({ page }) => {
  await page.clock.install()
  const tracker = await openWithTracker(page)
  await visitSignedOut(page)
  await page.goto("/rank-border/detail?region=jp&event=180&interval=3600&target=user:ann")

  const hero = page.getByTestId("rank-detail-hero")
  await expect(hero).toContainText("Ann jp 180", { timeout: 30_000 })
  await expect(hero).toContainText("9,000,000")
  await expect(hero).toContainText("Bea jp 180")
  await expect(page.getByTestId("rank-detail-daily").getByRole("row").nth(1)).toBeVisible()
  await expect(page.getByTestId("rank-detail-export")).toBeEnabled()

  // One chart larger, in its dialog.
  await page.getByRole("button", { name: "放大查看" }).nth(1).click()
  await expect(page.getByRole("dialog").locator("svg.rank-border-chart-svg")).toBeVisible()
  await page.keyboard.press("Escape")

  const reads = tracker.count("/details/user/ann")
  await page.clock.fastForward(15_000)
  await expect.poll(() => tracker.count("/details/user/ann")).toBeGreaterThan(reads)
  await page.locator('a[href="/"]').first().click()
  await expect(page).toHaveURL(`http://${APP_HOST}/`)
  const left = tracker.all()
  await page.clock.fastForward(120_000)
  await page.clock.fastForward(120_000)
  expect(tracker.all()).toBe(left)
})

test.describe("the page of a player on a phone", () => {
  test.use({ viewport: { width: 390, height: 664 } })

  test("another interval leaves the page where it is, another player opens at the top", async ({ page }) => {
    await openWithTracker(page)
    await visitSignedOut(page)
    await page.goto("/rank-border/detail?region=jp&event=180&interval=3600&target=user:ann")
    const hero = page.getByTestId("rank-detail-hero")
    await expect(hero).toContainText("Bea jp 180", { timeout: 30_000 })

    const interval = page.getByRole("combobox").first()
    await scrollTo(page, interval, 60)
    await interval.press("ArrowDown")
    await page.getByRole("option").last().click()
    await expect(page).not.toHaveURL(/[?&]interval=3600(?:&|$)/)
    expect(Math.abs(await topOf(page, interval) - 60)).toBeLessThan(2)

    const other = page.getByTestId("rank-detail-neighbours").getByRole("link", { name: /Bea/ })
    await scrollTo(page, other, 300)
    await press(page, other)
    await expect(page).toHaveURL(/[?&]target=user(?::|%3A)bea(?:&|$)/)
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0)
  })
})
