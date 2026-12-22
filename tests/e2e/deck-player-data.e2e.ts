import { expect, test, type Page } from "@playwright/test"
import { signIn } from "./session"

const OWN_UID = "123456789012345678"
const UPLOADED_TEAM = [11, 21, 31, 41, 51]

/** The uploaded data. Like the backend, the mock answers with the keys that were asked for and no others. */
const SUITE: Record<string, unknown> = {
  userGamedata: { userId: Number(OWN_UID), deck: 1 },
  userDecks: [deckOf(UPLOADED_TEAM)],
  userCards: [UPLOADED_TEAM, [12, 22, 32, 42, 52], [63, 73, 83, 93, 103]].flat()
    .map((cardId) => ({ cardId, level: 60, skillLevel: 1, masterRank: 0, episodes: [] })),
  userChallengeLiveSoloResults: [{ characterId: 1, highScore: 900_000 }],
  upload_time: 1_792_000_000,
}

function deckOf(cardIds: readonly number[]) {
  return { deckId: 1, leader: cardIds[0], ...Object.fromEntries(cardIds.map((id, index) => [`member${index + 1}`, id])) }
}

type Backend = {
  /** The team the game answers with; null while it cannot be reached. */
  liveTeam: number[] | null
  /** Holds the uploaded data back until it resolves. */
  suiteGate: Promise<void>
}

/** The deck page with a signed-in player and an engine that answers every search with its fixed cards. */
async function openDeckPage(page: Page, config: Record<string, unknown>) {
  const backend: Backend = { liveTeam: null, suiteGate: Promise.resolve() }
  await page.clock.setFixedTime(new Date("2026-10-21T08:00:00Z"))
  await page.addInitScript(([uid, saved]) => {
    // Nothing is read before the run asks for it.
    sessionStorage.setItem(`haruki-toolbox-once:bound-account-prefetch:toolbox-test:jp:${uid}`, String(Date.now()))
    localStorage.setItem("haruki:deck-recommend:saved-config", JSON.stringify({ version: 2, config: saved }))

    class FakeEngine extends EventTarget {
      postMessage(request: { type: string; requestId: string; options?: { fixed_cards?: number[] } }) {
        const answer = (event: object) => queueMicrotask(() =>
          this.dispatchEvent(new MessageEvent("message", { data: { requestId: request.requestId, elapsedMs: 1, ...event } })))
        if (request.type === "preload") answer({ type: "ready" })
        if (request.type === "load-data") answer({ type: "data-loaded", cacheHit: false })
        if (request.type === "dispose") answer({ type: "disposed" })
        if (request.type === "recommend") {
          const cards = (request.options?.fixed_cards ?? []).map((card_id) => ({ card_id, level: 60, default_image: "original" }))
          answer({ type: "done", result: { cost_ms: 1, decks: [{ score: 1_000_000, live_score: 1_000_000, total_power: 200_000, cards }] } })
        }
      }
      terminate() {}
    }
    const RealWorker = window.Worker
    window.Worker = function (url: string | URL, options?: WorkerOptions) {
      return String(url).includes("recommend-worker") ? new FakeEngine() : new RealWorker(url, options)
    } as unknown as typeof Worker
  }, [OWN_UID, config] as const)

  const files: Record<string, unknown> = {
    events: [{ id: 221, eventType: "marathon", name: "Event", startAt: 1792562400000, aggregateAt: 1792929599000 }],
    musics: [{ id: 1, title: "Song", publishedAt: 1601028000000, assetbundleName: "jacket_s_001" }],
    musicDifficulties: [{ musicId: 1, musicDifficulty: "expert", playLevel: 28, totalNoteCount: 1000 }],
    gameCharacters: [{ id: 1, unit: "light_sound", firstName: "Character", givenName: "1" }],
    cards: (SUITE.userCards as { cardId: number }[]).map(({ cardId }) => ({
      id: cardId, characterId: Math.floor(cardId / 10), prefix: `Card ${cardId}`, cardRarityType: "rarity_4", attr: "cool",
    })),
  }
  const hashes = Object.fromEntries(Object.keys(files).map((name, index) => [String(index + 1).repeat(64), name]))
  await page.route("**/*", async (route) => {
    const request = route.request()
    const url = new URL(request.url())
    if (url.host === "127.0.0.1:4173") return route.continue()
    const headers = {
      "access-control-allow-origin": request.headers().origin ?? "http://127.0.0.1:4173",
      "access-control-allow-credentials": "true",
      "access-control-allow-headers": request.headers()["access-control-request-headers"] ?? "authorization, content-type",
    }
    if (request.method() === "OPTIONS") return route.fulfill({ status: 204, headers })
    if (url.pathname.endsWith(`/${OWN_UID}/profile`)) {
      return backend.liveTeam
        ? route.fulfill({ headers, json: { userDeck: deckOf(backend.liveTeam) } })
        : route.fulfill({ status: 502, headers, json: { status: 502, message: "game server unavailable" } })
    }
    if (url.pathname.endsWith(`/${OWN_UID}/suite`)) {
      await backend.suiteGate
      const keys = (url.searchParams.get("key") ?? "").split(",")
      return route.fulfill({ headers, json: Object.fromEntries(keys.map((key) => [key, SUITE[key] ?? []])) })
    }
    if (url.host !== "sekai-api-cdn.haruki.seiunx.com") return route.abort()
    const name = hashes[url.pathname.split("/").at(-1) ?? ""]
    return route.fulfill({ headers: { "access-control-allow-origin": "*" }, json: url.pathname.endsWith("/current")
      ? { dataVersion: "7.1.0.12", contentHash: "deck-player-data", files: Object.entries(hashes).map(([sha256, key]) => ({ name: `${key}.json`, sha256 })) }
      : name ? files[name] : [] })
  })
  await signIn(page, {
    name: "Deck test", userId: "toolbox-test",
    gameAccountBindings: [{ server: "jp", userId: OWN_UID, verified: true, isDefault: true }],
  })
  await page.goto("/deck-recommend")
  return backend
}

const EVENT_CONFIG = { selectedMusicId: "1", selectedDifficulty: "expert", selectedEventId: "221", useCurrentDeck: true }
const runButton = (page: Page) => page.getByRole("button", { name: /^(开始推荐|重新推荐)$/ }).first()

async function run(page: Page) {
  await expect(runButton(page)).toBeEnabled({ timeout: 20_000 })
  await runButton(page).click()
}

test("the current team is the one the game answers now, and an uploaded one is named as such", async ({ page }) => {
  const backend = await openDeckPage(page, EVENT_CONFIG)
  const showsTeam = (ids: number[]) => expect(page.getByText(ids.map((id) => `#${id}`).join(" "))).toBeVisible()
  const uploadedNote = page.getByText("本次使用的是上传数据里的队伍")

  backend.liveTeam = [12, 22, 32, 42, 52]
  await run(page)
  await showsTeam(backend.liveTeam)
  await expect(uploadedNote).toHaveCount(0)

  // The browser holds the first team by now; the player has built another one in the game.
  backend.liveTeam = [63, 73, 83, 93, 103]
  await run(page)
  await showsTeam(backend.liveTeam)
  await expect(uploadedNote).toHaveCount(0)

  backend.liveTeam = null
  await run(page)
  await showsTeam(UPLOADED_TEAM)
  await expect(uploadedNote).toBeVisible()
})

test("a challenge team is compared with the uploaded high score", async ({ page }) => {
  await openDeckPage(page, { ...EVENT_CONFIG, recommendMode: "challenge", selectedCharacterId: "1", useCurrentDeck: false })
  await run(page)
  await page.getByRole("button", { name: "卡组 #1" }).click()
  await expect(page.getByText("挑战分差")).toBeVisible()
  await expect(page.getByText("+100,000")).toBeVisible()
})

test.describe("on a phone", () => {
  test.use({
    userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1",
    viewport: { width: 390, height: 844 },
  })

  test("leaving the page while the player's data is still loading reports no failure", async ({ page }) => {
    const backend = await openDeckPage(page, { ...EVENT_CONFIG, useCurrentDeck: false })
    let answerSuite = () => {}
    backend.suiteGate = new Promise((resolve) => { answerSuite = resolve })
    const suiteAnswered = page.waitForResponse((response) => response.url().includes(`/${OWN_UID}/suite`))
    await expect(runButton(page)).toBeEnabled({ timeout: 20_000 })
    const suiteAsked = page.waitForRequest((request) => request.url().includes(`/${OWN_UID}/suite`))
    await runButton(page).click()
    await suiteAsked

    await page.getByRole("main").getByRole("link", { name: "关于" }).click()
    await expect(page).toHaveURL(/\/about$/)
    answerSuite()
    await suiteAnswered
    // The run ends without a sign: give a message the time to appear, and look
    // once, as a waiting check would outlast it.
    await page.waitForTimeout(1_000)
    expect(await page.getByText("推荐失败").count()).toBe(0)
  })
})
