import { expect, test, type Page } from "@playwright/test"

const USER_ID = "8532047001"

type StoredItem = { musicId: number; vocalId: number | null; region: string; addedAt: string }
type StoredPlaylist = {
  id: string
  name: string
  kind: "normal" | "favorites"
  revision: number
  createdAt: string
  updatedAt: string
  items: StoredItem[]
}

/**
 * The backend's playlist endpoints, in memory: enough of the contract for the
 * pages to work (favorites alias, revision checked on reorder, envelope).
 */
async function mockPlaylistApi(page: Page, seed: (lists: StoredPlaylist[]) => void = () => {}) {
  const calls: string[] = []
  let clock = 0
  const now = () => new Date(Date.UTC(2026, 11, 10, 0, 0, clock++)).toISOString()
  const lists: StoredPlaylist[] = [
    { id: "00000000-0000-5000-8000-000000000001", name: "Favorites", kind: "favorites", revision: 1, createdAt: now(), updatedAt: now(), items: [] },
  ]
  seed(lists)

  const summary = (list: StoredPlaylist) => ({
    id: list.id,
    name: list.name,
    kind: list.kind,
    itemCount: list.items.length,
    coverItems: list.items.slice(0, 4).map(({ musicId, region }) => ({ musicId, region })),
    revision: list.revision,
    createdAt: list.createdAt,
    updatedAt: list.updatedAt,
  })
  const touch = (list: StoredPlaylist) => {
    list.revision += 1
    list.updatedAt = now()
  }

  await page.route(/\/api\/user\/[^/]+\/playlists/, async (route) => {
    const request = route.request()
    const headers = {
      "access-control-allow-origin": request.headers().origin ?? "*",
      "access-control-allow-credentials": "true",
      "access-control-allow-headers": "content-type, x-request-id, authorization",
      "access-control-allow-methods": "GET,POST,PUT,PATCH,DELETE,OPTIONS",
    }
    const method = request.method()
    if (method === "OPTIONS") {
      return route.fulfill({ status: 204, headers })
    }
    const url = new URL(request.url())
    const [, pid, items, tail] = url.pathname.split("/").slice(4)
    const body = request.postDataJSON() as { name?: string; items?: Array<{ musicId: number; region: string; vocalId?: number }>; revision?: number; musicIds?: number[] } | null
    calls.push(`${method} ${url.pathname.split("/").slice(4).join("/")}${url.search}`)
    const reply = (status: number, message: string, updatedData?: unknown) => route.fulfill({
      status,
      headers,
      contentType: "application/json",
      body: JSON.stringify({ status, message, ...(updatedData === undefined ? {} : { updatedData }) }),
    })
    const add = (list: StoredPlaylist, incoming: NonNullable<NonNullable<typeof body>["items"]>) => {
      const added: number[] = []
      const skipped: number[] = []
      for (const item of incoming) {
        if (list.items.some((stored) => stored.musicId === item.musicId)) {
          skipped.push(item.musicId)
          continue
        }
        list.items.push({ musicId: item.musicId, vocalId: item.vocalId ?? null, region: item.region, addedAt: now() })
        added.push(item.musicId)
      }
      return { added, skipped }
    }

    if (!pid) {
      if (method === "GET") {
        const musicId = url.searchParams.get("musicId")
        return reply(200, "ok", {
          items: lists.map((list) => ({
            ...summary(list),
            ...(musicId ? { containsMusic: list.items.some((item) => item.musicId === Number(musicId)) } : {}),
          })),
          total: lists.length,
          limits: { maxPlaylists: 100, maxItemsPerPlaylist: 1000 },
        })
      }
      const created: StoredPlaylist = { id: `00000000-0000-7000-8000-00000000000${lists.length + 1}`, name: body?.name ?? "", kind: "normal", revision: 1, createdAt: now(), updatedAt: now(), items: [] }
      add(created, body?.items ?? [])
      lists.push(created)
      return reply(201, "playlist created", { ...summary(created), items: created.items })
    }

    const list = lists.find((entry) => entry.id === pid || (pid === "favorites" && entry.kind === "favorites"))
    if (!list) {
      return reply(404, "playlist not found")
    }
    if (!items) {
      if (method === "GET") return reply(200, "ok", { ...summary(list), items: list.items })
      if (method === "PATCH") {
        list.name = body?.name ?? list.name
        touch(list)
        return reply(200, "playlist renamed", summary(list))
      }
      lists.splice(lists.indexOf(list), 1)
      return reply(200, "playlist deleted")
    }
    if (!tail) {
      const result = add(list, body?.items ?? [])
      if (result.added.length > 0) touch(list)
      return reply(200, "playlist items added", { ...result, playlist: summary(list) })
    }
    if (tail === "order") {
      if (body?.revision !== list.revision) return reply(409, "playlist revision conflict")
      list.items = (body.musicIds ?? []).map((musicId) => list.items.find((item) => item.musicId === musicId)!)
      touch(list)
      return reply(200, "playlist reordered", { ...summary(list), items: list.items })
    }
    const at = list.items.findIndex((item) => item.musicId === Number(tail))
    if (at < 0) return reply(404, "playlist item not found")
    list.items.splice(at, 1)
    touch(list)
    return reply(200, "playlist item removed", summary(list))
  })

  return { calls, lists }
}

async function signIn(page: Page) {
  await page.addInitScript((userId) => {
    sessionStorage.setItem("user", JSON.stringify({
      name: "Tester",
      userId,
      role: "user",
      sessionToken: "test-token",
      tokenExpiration: 4_102_444_800,
    }))
    localStorage.setItem("settings", JSON.stringify({ locale: "zh-CN", theme: "light" }))
  }, USER_ID)
}

const practice = (): StoredPlaylist => ({
  id: "00000000-0000-7000-8000-0000000000aa",
  name: "练习",
  kind: "normal",
  revision: 3,
  createdAt: "2026-12-09T00:00:00Z",
  updatedAt: "2026-12-09T00:00:00Z",
  items: [10, 1, 3].map((musicId) => ({ musicId, vocalId: null, region: "jp", addedAt: "2026-12-09T00:00:00Z" })),
})

const rowOrder = (page: Page) => page
  .getByTestId("music-playlist-items")
  .locator("li")
  .evaluateAll((rows) => rows.map((row) => row.getAttribute("data-reorder-key")))

test("a guest is sent to the login page and back", async ({ page }) => {
  // The login page leaves for the identity service at once, so the visit is read from the navigations.
  const visited: string[] = []
  page.on("framenavigated", (frame) => {
    if (frame === page.mainFrame()) visited.push(frame.url())
  })
  await page.goto("/music/playlists")

  await expect
    .poll(() => visited.some((url) => /\/user\/login\?redirect=\/music\/playlists/.test(url)))
    .toBe(true)
})

test("playlists are listed favorites first and a new one opens empty", async ({ page }) => {
  await signIn(page)
  const api = await mockPlaylistApi(page, (lists) => lists.push(practice()))
  await page.goto("/music/playlists")

  const cards = page.getByTestId("music-playlist-grid").locator("li")
  await expect(cards).toHaveCount(2)
  // The built-in list is named by the page, not by what the backend stores.
  await expect(cards.nth(0)).toContainText("我喜欢的")
  await expect(cards.nth(1)).toContainText("练习")
  await expect(cards.nth(1)).toContainText("3 首")

  await page.getByTestId("music-playlist-create").click()
  await page.getByTestId("music-playlist-name-submit").click()
  await expect(page.locator("#music-playlist-name-error")).toHaveText("请输入歌单名称")
  await page.locator("#music-playlist-name").fill("通勤")
  await page.getByTestId("music-playlist-name-submit").click()

  await expect(page).toHaveURL(/\/music\/playlists\/00000000-0000-7000-8000-/)
  await expect(page.getByRole("heading", { level: 1, name: "通勤" })).toBeVisible()
  await expect(page.getByText("歌单里还没有歌曲")).toBeVisible()
  expect(api.lists.map((list) => list.name)).toEqual(["Favorites", "练习", "通勤"])
})

test("a playlist is reordered from the keyboard with the revision it was read at", async ({ page }) => {
  await signIn(page)
  const api = await mockPlaylistApi(page, (lists) => lists.push(practice()))
  await page.goto(`/music/playlists/${practice().id}`)

  await expect.poll(() => rowOrder(page)).toEqual(["10", "1", "3"])
  await page.getByTestId("music-playlist-items").locator("li").first().locator("[data-reorder-grip]").focus()
  await page.keyboard.press("ArrowDown")
  await page.keyboard.press("ArrowDown")

  await expect.poll(() => rowOrder(page)).toEqual(["1", "3", "10"])
  // The grip stays under the keys through both moves.
  await expect(page.getByTestId("music-playlist-items").locator("li").nth(2).locator("[data-reorder-grip]")).toBeFocused()
  await expect.poll(() => api.lists[1].items.map((item) => item.musicId)).toEqual([1, 3, 10])
  // No write was refused: each carried the revision the one before returned.
  expect(api.calls.filter((call) => call.startsWith("GET playlists/00000000-0000-7000"))).toHaveLength(1)
})

test("a song is removed, the playlist renamed and then deleted", async ({ page }) => {
  await signIn(page)
  const api = await mockPlaylistApi(page, (lists) => lists.push(practice()))
  await page.goto(`/music/playlists/${practice().id}`)

  await page.getByTestId("music-playlist-item-remove").first().click()
  await expect.poll(() => rowOrder(page)).toEqual(["1", "3"])
  await expect.poll(() => api.lists[1].items.length).toBe(2)

  await page.getByTestId("music-playlist-more").click()
  await page.getByTestId("music-playlist-rename").click()
  await expect(page.locator("#music-playlist-name")).toHaveValue("练习")
  await page.locator("#music-playlist-name").fill("通勤")
  await page.getByTestId("music-playlist-name-submit").click()
  await expect(page.getByRole("heading", { level: 1, name: "通勤" })).toBeVisible()

  await page.getByTestId("music-playlist-more").click()
  await page.getByTestId("music-playlist-delete").click()
  await page.getByRole("alertdialog").getByRole("button", { name: "删除歌单" }).click()

  await expect(page).toHaveURL(/\/music\/playlists$/)
  await expect(page.getByTestId("music-playlist-grid").locator("li")).toHaveCount(1)
})

test("favorites cannot be renamed or deleted, and a missing playlist says so", async ({ page }) => {
  await signIn(page)
  await mockPlaylistApi(page, (lists) => lists[0].items.push({ musicId: 10, vocalId: null, region: "jp", addedAt: "2026-12-09T00:00:00Z" }))
  await page.goto("/music/playlists/favorites")

  await expect(page.getByRole("heading", { level: 1, name: "我喜欢的" })).toBeVisible()
  await page.getByTestId("music-playlist-more").click()
  await expect(page.getByRole("menuitem")).toHaveCount(1)
  await page.keyboard.press("Escape")

  await page.goto("/music/playlists/00000000-0000-7000-8000-00000000dead")
  await expect(page.getByText("歌单不存在")).toBeVisible()
})
