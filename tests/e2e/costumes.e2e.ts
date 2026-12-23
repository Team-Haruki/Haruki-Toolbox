import { expect, test, type Locator, type Page, type Route } from "./test"

// The costume dressup and the card page's 3D preview against a small mirror of three characters. The mirror lists the
// parts but has no bundles, so everything around the model is tested here and the model itself ends in its error state.

// The dev server hands out the engine and its worker for the first time here.
test.describe.configure({ timeout: 60_000 })

const MIRROR = "https://sekai-assets-haruki.seiunx.net/raw-bundles/"
const CHINA_MIRROR = "https://sekai-assets-cn03-she01-cdn.haruki.seiunx.com/raw-bundles/"
const ENGINE = "/costumes/vendor/haruki-3d-engine/"

const CHARACTERS = [
  { id: 1, firstName: "星乃", givenName: "一歌", unit: "light_sound" },
  { id: 2, firstName: "天馬", givenName: "咲希", unit: "light_sound" },
  { id: 3, firstName: "望月", givenName: "穂波", unit: "light_sound" },
]
const gameCharacters = CHARACTERS.map((character) =>
  ({ ...character, gender: "female", figure: "ladies", breastSize: "s", height: 160, supportUnitType: "none" }))
const gameCharacterUnits = CHARACTERS.map(({ id, unit }) => ({
  id,
  gameCharacterId: id,
  unit,
  colorCode: "#33aaee",
  skinColorCode: "#ffeeee",
  skinShadowColorCode1: "#eedddd",
  skinShadowColorCode2: "#ddcccc",
}))

/** A character's parts: `<id>01` / `02` bodies, `<id>11` a full head set, `<id>12` an accessory, `<id>21` / `22` hairs, and the unset head. */
function parts(id: number) {
  const part = (costume3dId: number, partType: string, name: string, headType: string | null = null) =>
    ({ id: costume3dId, partType, name: `${name} ${id}`, headType })
  return [
    { ...part(id * 2 - 1, "head", "无头饰", "head_only"), bare: true },
    part(id * 100 + 1, "body", "制服"),
    part(id * 100 + 2, "body", "便服"),
    part(id * 100 + 11, "head", "发饰套装", "head_and_hair"),
    part(id * 100 + 12, "head", "蝴蝶结", "head_only"),
    part(id * 100 + 21, "hair", "原发型"),
    part(id * 100 + 22, "hair", "新发型"),
  ].map((entry) => ({ bare: false, ...entry }))
}

/** Character 3 lends this body too, as a second default outfit. */
const SECOND_OUTFIT = 302

/** What the mirror serves as `master/characters/<id>.json`. */
function characterSlice(id: number, { forbidden, sources }: Pick<MirrorState, "forbidden" | "sources">) {
  const unit = "light_sound"
  return {
    version: "1",
    gameCharacters,
    gameCharacterUnits,
    gameCharacterUnit3dMotions: [{ id, gameCharacterUnitId: id, motionType: "costume_setting", assetbundleName: `${id}_00` }],
    character3ds: [{ id, characterType: "game_character", characterId: id, unit, name: String(id), bodyCostume3dId: id * 100 + 1, headCostume3dId: id * 2 - 1, hairCostume3dId: id * 100 + 21 }],
    costume3ds: parts(id).map((part) => ({ id: part.id, costume3dGroupId: 1000 * part.id, name: part.name, partType: part.partType, colorId: 1, colorName: "普通", characterId: id, assetbundleName: part.id === SECOND_OUTFIT ? "body_default_02" : `cos_${part.partType}` })),
    costume3dModels: parts(id).map((part) => ({ id: part.id, costume3dId: part.id, unit, assetbundleName: part.bare ? "head_default_01" : "01/0001", headCostume3dAssetbundleType: part.headType })),
    costume3dModelNotAvailablePatterns: forbidden.map(({ head, hair }, index) => ({ id: index + 1, headCostume3dId: head, hairCostume3dId: hair, unit })),
    costume3dModelDefaultHairs: [11, 12].map((head) => ({ id: head, headCostume3dId: id * 100 + head, hairCostume3dId: id * 100 + 22, unit })),
    costume3dSources: sources,
  }
}

const BUNDLES = [
  "live_pv/model/characterv2/body/01/0001/ladies_s",
  "live_pv/model/characterv2/face/01/0001",
  "live_pv/model/characterv2/head_optional/01/0001",
  ...CHARACTERS.map(({ id }) => `character/motion/costume_setting/${id}_00`),
]
const catalog = {
  version: "1",
  bundles: Object.fromEntries(BUNDLES.map((bundleName) => [bundleName, { bundleName, hash: "h", crc: 0, fileSize: 1, dependencies: [] }])),
}

type MirrorState = {
  /** Requested URLs, the 3D engine's files and the mirror's. */
  requested: string[]
  /** Whether the mirror answers. */
  up: boolean
  /** The version `current.json` names; only version 1 is there. */
  version: string
  /** Holds a character's slice back until it resolves. */
  hold: Map<number, Promise<void>>
  /** The characters whose slices are missing. */
  missing: Set<number>
  /** Where costumes come from, and when they do. */
  sources: { costume3dId: number; source: string; releaseAt?: number }[]
  forbidden: { head: number; hair: number }[]
  /** How many requests of the engine's worker script still fail. */
  workerDrops: number
  /** Answers the backdrop's files; without it they are missing. */
  backdrop: ((route: Route) => Promise<void>) | null
  /** Whether the mirror has the characters' rows in columns too. */
  compact: boolean
}

/** A character's tables as the mirror's smaller files have them: columns, ids as differences. */
function inColumns(slice: ReturnType<typeof characterSlice>) {
  const { version, ...tables } = slice
  expect(version).toBe("1")
  return Object.fromEntries(Object.entries(tables as Record<string, Record<string, unknown>[]>).map(([name, rows]) => {
    if (rows.length === 0) {
      return [name, []]
    }
    const keys = [...new Set(rows.flatMap((row) => Object.keys(row)))]
    const cells = Object.fromEntries(keys.map((key) => [key, rows.map((row) => row[key] ?? null)]))
    const optional = Object.fromEntries(keys.filter((key) => rows.some((row) => !(key in row))).map((key) => [key, true]))
    if (rows.every((row) => typeof row.id === "number")) {
      cells.id = rows.map((row, index) => Number(row.id) - Number(index > 0 ? rows[index - 1]!.id : 0))
      return [name, { ...cells, __ENUM__: {}, __OPTIONAL__: optional, __DELTA__: { id: true } }]
    }
    return [name, { ...cells, __ENUM__: {}, __OPTIONAL__: optional }]
  }))
}

const json = (route: Route, body: unknown, status = 200) =>
  route.fulfill({ status, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(body) })

type Setup = Partial<MirrorState> & { region?: string; endpoint?: string; master?: Record<string, unknown> }

/** Serves the app, its master data (`master`) and the mirror on both routes; everything else fails. */
async function open(page: Page, path: string, { region = "jp", endpoint = "global", master = {}, ...setup }: Setup = {}) {
  const state: MirrorState = { requested: [], up: true, version: "1", hold: new Map(), missing: new Set(), sources: [], forbidden: [], workerDrops: 0, backdrop: null, compact: false, ...setup }
  const files: Record<string, unknown> = { gameCharacters, gameCharacterUnits, ...master }
  const hashes = Object.fromEntries(Object.keys(files).map((name, index) => [index.toString(16).padStart(2, "0").repeat(32), name]))
  await page.addInitScript(([server, route]) => {
    if (!localStorage.getItem("settings")) {
      localStorage.setItem("settings", JSON.stringify({
        locale: "zh-CN",
        sekaiCatalogRegion: server,
        sekaiCatalogRegionMode: "manual",
        preferredAssetEndpoint: route,
        assetEndpointManuallySelected: true,
      }))
    }
  }, [region, endpoint])
  await page.route("**/*", async (route) => {
    const url = new URL(route.request().url())
    const mirrored = url.href.startsWith(MIRROR) || url.href.startsWith(CHINA_MIRROR)
    if (url.pathname.includes(ENGINE) || mirrored) {
      state.requested.push(url.href)
    }
    if (url.pathname.includes("/assets/originalPartWorker") && state.workerDrops > 0) {
      state.workerDrops -= 1
      return route.abort()
    }
    if (url.host === "127.0.0.1:4173") {
      return route.continue()
    }
    if (mirrored) {
      const file = url.pathname.split("/android/")[1] ?? ""
      if (!state.up) {
        return json(route, {}, 404)
      }
      if (file === "current.json") {
        return json(route, { catalog: `catalogs/${state.version}.json`, ...(state.compact ? { compactMaster: "master/compact/", dataVersion: "1" } : {}) })
      }
      if (file.startsWith("ui/archive-background/") && state.backdrop) {
        return state.backdrop(route)
      }
      if (file === "catalogs/1.json") {
        return json(route, catalog)
      }
      const compactId = state.compact ? Number(/^master\/compact\/(\d+)\.json$/.exec(file)?.[1]) : 0
      if (CHARACTERS.some((character) => character.id === compactId)) {
        return json(route, inColumns(characterSlice(compactId, state)))
      }
      const id = Number(/^master\/characters\/(\d+)\.json$/.exec(file)?.[1])
      if (CHARACTERS.some((character) => character.id === id) && !state.missing.has(id)) {
        await state.hold.get(id)
        return json(route, characterSlice(id, state)).catch(() => undefined)
      }
      return json(route, {}, 404)
    }
    if (url.host !== "sekai-api-cdn.haruki.seiunx.com") {
      return route.request().resourceType() === "image" ? route.fulfill({ status: 404 }) : route.abort()
    }
    if (url.pathname.endsWith("/current")) {
      return json(route, { dataVersion: "1", contentHash: "costumes", files: Object.entries(hashes).map(([sha256, name]) => ({ name: `${name}.json`, sha256 })) })
    }
    return json(route, files[hashes[url.pathname.split("/").at(-1) ?? ""] ?? ""] ?? [])
  })
  await page.goto(path)
  return state
}

/** Follows an in-app link. */
function push(page: Page, path: string) {
  return page.evaluate((target) => {
    const root = document.querySelector("#app") as unknown as { __vue_app__: { config: { globalProperties: { $router: { push(to: string): void } } } } }
    root.__vue_app__.config.globalProperties.$router.push(target)
  }, path)
}

/** The outfit is filled in, so the part lists came through the engine's worker. */
async function dressed(page: Page, outfit: Record<string, string>) {
  await expect.poll(() => query(page), { timeout: 30_000 }).toMatchObject(outfit)
}

const query = (page: Page) => Object.fromEntries(new URL(page.url()).searchParams)
const tile = (page: Page, name: string) => page.getByRole("radio", { name, exact: true })
const slot = (page: Page, name: string) => page.getByRole("group", { name: "选择部件" }).getByRole("button", { name })

test("the dressup opens on the stock outfit and resets to it", async ({ page }) => {
  await open(page, "/costumes")
  await expect(page.getByRole("heading", { name: "服装搭配" })).toBeVisible()
  await dressed(page, { characterId: "1", body: "101", head: "1", hair: "121" })

  await tile(page, "便服 1").click()
  await expect.poll(() => query(page).body).toBe("102")
  await page.getByRole("button", { name: "恢复默认" }).click()
  await expect.poll(() => query(page).body).toBe("101")
  // No bundle is served: the model ends in its error, the page around it works.
  await expect(page.getByText("3D 模型加载失败")).toBeVisible()
})

/** Scrolls until `target` is `top` pixels below the window's top, on a page long enough for that, and says where the page is then. */
async function scrollTo(page: Page, target: Locator, top: number) {
  const reached = await target.evaluate((element, offset) => {
    document.body.style.paddingBottom = "100vh"
    window.scrollTo(0, window.scrollY + element.getBoundingClientRect().top - offset)
    return element.getBoundingClientRect().top
  }, top)
  expect(Math.abs(reached - top)).toBeLessThan(2)
  return page.evaluate(() => window.scrollY)
}

/** Presses `target` where it is; `click()` would scroll the page first. */
async function press(page: Page, target: Locator) {
  const box = (await target.boundingBox())!
  await page.mouse.click(box.x + box.width / 2, box.y + 40)
}

test.describe("on a phone", { tag: "@webkit" }, () => {
  test.use({ viewport: { width: 390, height: 560 } })

  test("a pick leaves the page where it is, the stage in view", async ({ page }) => {
    await open(page, "/costumes")
    await dressed(page, { characterId: "1", body: "101", head: "1", hair: "121" })
    const y = await scrollTo(page, tile(page, "便服 1"), 350)
    await press(page, tile(page, "便服 1"))
    await expect.poll(() => query(page).body).toBe("102")
    // The router scrolls right after the address changed.
    await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))))
    expect(y).toBeGreaterThan(0)
    expect(await page.evaluate(() => window.scrollY)).toBe(y)
    await expect(page.getByTestId("costume-stage")).toBeInViewport({ ratio: 0.9 })
    await expect(slot(page, "发型")).toBeInViewport()
  })

  test("the stage makes room for the search, and comes back after the pick", async ({ page }) => {
    await open(page, "/costumes")
    await dressed(page, { characterId: "1", body: "101", head: "1", hair: "121" })
    const search = page.getByRole("searchbox", { name: "搜索名称或 ID..." })
    await search.focus()
    await search.fill("便服")
    await expect(tile(page, "制服 1")).toHaveCount(0)
    // Where the stage would be: it must not come back under the finger.
    await scrollTo(page, tile(page, "便服 1"), 120)
    await expect(page.getByTestId("costume-stage")).not.toBeInViewport()
    await press(page, tile(page, "便服 1"))
    await expect.poll(() => query(page).body).toBe("102")
    await expect(page.getByTestId("costume-stage")).toBeInViewport({ ratio: 0.9 })
    await expect(tile(page, "便服 1")).toBeInViewport({ ratio: 0.9 })
    // In the viewport is not enough: the stage and the tabs lie over the list.
    await expect.poll(() => tile(page, "便服 1").evaluate((element) => {
      const { left, top, width } = element.getBoundingClientRect()
      return element.contains(document.elementFromPoint(left + width / 2, top + 4))
    })).toBe(true)
  })

  test("the rarer actions are in one menu", async ({ page }) => {
    await open(page, "/costumes?body=102")
    await dressed(page, { characterId: "1", body: "102" })
    await expect(page.getByRole("button", { name: "恢复默认" })).toBeHidden()
    await page.getByRole("button", { name: "更多操作" }).click()
    await page.getByRole("menuitem", { name: "恢复默认" }).click()
    await expect.poll(() => query(page).body).toBe("101")
  })
})

test("the dressup reads the characters' rows in columns where the mirror has them", async ({ page }) => {
  const state = await open(page, "/costumes", { compact: true })
  await dressed(page, { characterId: "1", body: "101", head: "1", hair: "121" })
  await tile(page, "便服 1").click()
  await expect.poll(() => query(page).body).toBe("102")
  expect(state.requested.some((url) => url.endsWith("/master/compact/1.json"))).toBe(true)
  expect(state.requested.filter((url) => url.includes("/master/characters/"))).toEqual([])
})

test("reset gives the borrowed parts back too", async ({ page }) => {
  await open(page, "/costumes?characterId=1&hairFrom=2&hairFromHair=222&bodyFrom=3")
  await dressed(page, { body: "101", hairFrom: "2", hairFromHair: "222", bodyFrom: "3" })
  await expect(page.getByText("望月穂波的初始服装（借用）")).toBeVisible()

  await page.getByRole("button", { name: "恢复默认" }).click()
  await expect.poll(() => Object.keys(query(page)).filter((name) => name.includes("From"))).toEqual([])
  await expect(page.getByText("（借用）")).toHaveCount(0)
})

test("a lender's tiles never pair with another lender", async ({ page }) => {
  let release = () => {}
  const held = new Promise<void>((resolve) => { release = resolve })
  await open(page, "/costumes?characterId=1&hairFrom=2&hairFromHair=222", { hold: new Map([[3, held]]) })
  await dressed(page, { hair: "121" })
  await slot(page, "发型").click()
  await expect(tile(page, "新发型 2")).toHaveAttribute("aria-checked", "true")

  await page.getByRole("tab", { name: "望月穂波" }).click()
  await expect(page.getByText("正在读取发型…")).toBeVisible()
  await expect(tile(page, "新发型 2")).toHaveCount(0)
  expect(query(page)).toMatchObject({ hairFrom: "2", hairFromHair: "222" })

  release()
  await tile(page, "新发型 3").click()
  await expect.poll(() => query(page)).toMatchObject({ hairFrom: "3", hairFromHair: "322" })
})

test("a link's parts that are not there, or cannot be worn together, are corrected", async ({ page }) => {
  const state = await open(page, "/costumes?characterId=1&body=999&hairFrom=2&hairFromHair=999&bodyFrom=3&bodyFromBody=999&motion=result:9:idol")
  await dressed(page, { body: "101" })
  await expect.poll(() => Object.keys(query(page)).filter((name) => name.includes("From") || name === "motion")).toEqual([])

  state.forbidden = [{ head: 112, hair: 121 }]
  await page.goto("/costumes?characterId=1&head=112&hair=121")
  await dressed(page, { head: "112", hair: "122" })
})

/** The stage's Retry. */
const retryStage = (page: Page) => page.getByText("3D 模型加载失败").locator("..").getByRole("button").click()

test("a borrowed part waits for its lender's list, which retry reads again", async ({ page }) => {
  const state = await open(page, "/costumes?characterId=1&hairFrom=2&hairFromHair=999&bodyFrom=3&bodyFromBody=999", { missing: new Set([2, 3]) })
  // The model asks for the backdrop when it starts to load.
  const started = () => state.requested.some((url) => url.includes("/ui/archive-background/"))
  await expect(page.getByText(/characters\/2\.json: HTTP 404/)).toBeVisible({ timeout: 30_000 })
  expect(started()).toBe(false)

  state.missing.delete(2)
  await retryStage(page)
  await expect(page.getByText(/characters\/3\.json: HTTP 404/)).toBeVisible()
  await expect.poll(() => query(page).hairFrom).toBeUndefined()
  expect(query(page).bodyFrom).toBe("3")
  expect(started()).toBe(false)

  state.missing.clear()
  await retryStage(page)
  await expect.poll(() => Object.keys(query(page)).filter((name) => name.includes("From"))).toEqual([])
  await expect.poll(started).toBe(true)
})

const outfits = (page: Page) => page.getByRole("radiogroup", { name: "其他角色的初始服装" })

test("lenders' outfits that could not be read are asked for again by retry", async ({ page }) => {
  const state = await open(page, "/costumes?characterId=1&hairFrom=2&hairFromHair=222", { missing: new Set([3]) })
  const failed = page.getByText("部分初始服装加载失败")
  await expect(failed).toBeVisible({ timeout: 30_000 })
  await expect(outfits(page).getByRole("radio")).toHaveCount(2)

  state.missing.clear()
  await failed.locator("..").getByRole("button", { name: "重试" }).click()
  await expect(failed).toHaveCount(0)
  // While a lender's list is not there, one plain tile stands for it.
  await expect(outfits(page).getByRole("radio", { name: "望月穂波 · 便服 3" })).toBeVisible()
  await expect(outfits(page).getByRole("radio")).toHaveCount(3)
  expect(query(page)).toMatchObject({ hairFrom: "2", hairFromHair: "222" })
})

test("a link naming the lender's own unit and first outfit wears the same tile as one that does not", async ({ page }) => {
  await open(page, "/costumes?characterId=1&bodyFrom=3&bodyFromUnit=light_sound&bodyFromBody=301")
  const worn = outfits(page).getByRole("radio", { name: "望月穂波", exact: true })
  await expect(worn).toHaveAttribute("aria-checked", "true", { timeout: 30_000 })
  await expect.poll(() => Object.keys(query(page)).filter((name) => name.includes("From"))).toEqual(["bodyFrom"])
  await worn.click()
  await expect(worn).toHaveAttribute("aria-checked", "false")
  await expect.poll(() => query(page).bodyFrom).toBeUndefined()
})

test("a costume comes out at its release time, also for a character seen before", async ({ page }) => {
  const releaseAt = Date.UTC(2030, 0, 1)
  await page.clock.install({ time: releaseAt - 3_600_000 })
  const state = await open(page, "/costumes", { sources: [{ costume3dId: 102, source: "shop", releaseAt }] })
  await expect(tile(page, "制服 1")).toBeVisible({ timeout: 30_000 })
  await expect(tile(page, "便服 1")).toHaveCount(0)

  const characters = page.getByRole("radiogroup", { name: "角色" }).getByRole("radio")
  await characters.nth(1).click()
  await expect(tile(page, "便服 2")).toBeVisible()
  await page.clock.setSystemTime(releaseAt)
  await characters.nth(0).click()
  await expect(tile(page, "便服 1")).toBeVisible()
  expect(state.requested.filter((url) => url.endsWith("/1.json") && url.includes("/master/"))).toHaveLength(1)
})

test("a full head set is worn although the unit lists it against every hair", async ({ page }) => {
  await open(page, "/costumes", { forbidden: [{ head: 111, hair: 121 }, { head: 111, hair: 122 }] })
  await dressed(page, { head: "1", hair: "121" })
  await slot(page, "头饰").click()
  // Its badges are part of the tile's name.
  const set = tile(page, "专属 发型 发饰套装 1")
  await set.click()
  await expect(set).toHaveAttribute("aria-checked", "true")
  await expect.poll(() => query(page).head).toBe("111")
})

test("a borrowed head has no accessory of its own to show alone", async ({ page }) => {
  await open(page, "/costumes?characterId=1&headFrom=2&headFromHead=211&part=accessory")
  await dressed(page, { headFrom: "2", hair: "121" })
  await expect(page.getByText("天馬咲希「发饰套装 2」的头饰（借用）")).toBeVisible()
  await expect(page.getByRole("button", { name: "仅头饰" })).toBeDisabled()
})

test("opening the page anew from the menu fills the outfit again", async ({ page }) => {
  await open(page, "/costumes?characterId=1&body=102")
  await dressed(page, { body: "102", hair: "121" })
  await push(page, "/costumes")
  await expect.poll(() => query(page)).toMatchObject({ characterId: "1", body: "101", hair: "121" })

  // Leaving takes nothing along into the next page's address.
  await push(page, "/about")
  await expect(page.getByRole("heading", { name: "服装搭配" })).toHaveCount(0)
  expect(Object.keys(query(page)).filter((name) => name !== "region")).toEqual([])
})

test("missing content shows an error, and retry loads it once it is there", async ({ page }) => {
  const state = await open(page, "/costumes", { up: false })
  await expect(page.getByText("该角色的 3D 部件清单加载失败")).toBeVisible({ timeout: 30_000 })
  await expect(page.getByText("3D 模型加载失败")).toBeVisible()
  await expect(page.getByText(/current\.json: HTTP 404/).first()).toBeVisible()

  state.up = true
  await page.getByRole("button", { name: "重试" }).first().click()
  await expect(tile(page, "制服 1")).toBeVisible()
})

/** How often the mirror's version was asked for. */
const versionReads = (state: MirrorState) => state.requested.filter((url) => url.endsWith("/current.json")).length

// The browser or the CDN can still have the old current.json when its catalog is gone.
for (const [name, press] of [
  ["the rack's", (page: Page) => page.locator("p", { hasText: "该角色的 3D 部件清单加载失败" }).locator("..").getByRole("button", { name: "重试" }).click()],
  ["the stage's", (page: Page) => page.getByText("3D 模型加载失败").locator("..").getByRole("button").click()],
] as const) {
  test(`${name} retry reads the mirror's version anew, once`, async ({ page }) => {
    const state = await open(page, "/costumes", { version: "0" })
    await expect(page.getByText(/catalogs\/0\.json: HTTP 404/).first()).toBeVisible({ timeout: 30_000 })
    expect(versionReads(state)).toBe(1)

    state.version = "1"
    await press(page)
    await expect(tile(page, "制服 1")).toBeVisible({ timeout: 15_000 })
    // The model asks for its bundles on the same content.
    await expect.poll(() => state.requested.some((url) => url.includes("/bundles/"))).toBe(true)
    expect(versionReads(state)).toBe(2)
  })
}

// A phone does this to a page in the background. Without bundles the model fails on the new canvas as on the old one.
test("the model is loaded anew when the browser took the graphics memory and gives it back", async ({ page }) => {
  const state = await open(page, "/costumes")
  await expect(page.getByText("3D 模型加载失败")).toBeVisible({ timeout: 30_000 })
  const bundleReads = () => state.requested.filter((url) => url.includes("/bundles/")).length
  const before = bundleReads()

  await page.locator("canvas").evaluate(async (element: HTMLCanvasElement) => {
    element.dataset.taken = ""
    const context = element.getContext("webgl2")?.getExtension("WEBGL_lose_context")
    const lost = new Promise((resolve) => element.addEventListener("webglcontextlost", resolve, { once: true }))
    context?.loseContext()
    await lost
    setTimeout(() => context?.restoreContext())
  })
  await expect(page.locator("canvas[data-taken]")).toHaveCount(0)
  await expect(page.locator("canvas")).toHaveCount(1)
  await expect.poll(bundleReads).toBeGreaterThan(before)
  await expect(page.getByText("3D 模型加载失败")).toBeVisible()
  // On the content it had.
  expect(versionReads(state)).toBe(1)
})

test("a backdrop that fails after the switch to the plain frame does not come back", async ({ page }) => {
  let fail = () => {}
  const failed = new Promise<void>((resolve) => { fail = resolve })
  const asked = { china: 0, global: 0 }
  await open(page, "/costumes", {
    endpoint: "china_cdn",
    backdrop: async (route) => {
      const china = route.request().url().startsWith(CHINA_MIRROR)
      asked[china ? "china" : "global"] += 1
      if (china) {
        await failed
      }
      await json(route, {}, 404)
    },
  })
  await expect.poll(() => asked.china, { timeout: 30_000 }).toBeGreaterThan(0)
  await page.getByRole("combobox", { name: "背景" }).click()
  await page.getByRole("option", { name: "纯色背景" }).click()
  await expect.poll(() => query(page).bg).toBe("plain")

  const answered = page.waitForEvent("requestfinished", (request) => request.url().startsWith(`${CHINA_MIRROR}jp/android/ui/`))
  fail()
  await answered
  await page.waitForTimeout(500)
  expect(asked.global).toBe(0)

  // Switched on again, it takes the fallback.
  await page.getByRole("combobox", { name: "背景" }).click()
  await page.getByRole("option", { name: "游戏背景" }).click()
  await expect.poll(() => asked.global).toBeGreaterThan(0)
})

test("a worker that did not start is started again, also by retry", async ({ page }) => {
  // The first start and its three repeats fail, then one more.
  const state = await open(page, "/costumes", { workerDrops: 5 })
  await expect(page.getByText(/worker script failed to load/).first()).toBeVisible({ timeout: 30_000 })
  expect(state.workerDrops).toBe(1)
  await page.getByRole("button", { name: "重试" }).first().click()
  await expect(tile(page, "制服 1")).toBeVisible({ timeout: 15_000 })
  expect(state.workerDrops).toBe(0)
})

const cardMaster = (names: { group: string; color: string }) => ({
  cards: [{ id: 1, characterId: 1, cardRarityType: "rarity_4", attr: "cute", supportUnit: "none", prefix: "卡面", assetbundleName: "res001_no001", releaseAt: 1_600_000_000_000, skillId: 1 }],
  cardCostume3ds: [{ cardId: 1, costume3dId: 102 }],
  costume3ds: [{ id: 102, costume3dGroupId: 102_000, partType: "body", colorId: 1, colorName: names.color, name: names.group, assetbundleName: "cos0102_body" }],
  costume3dGroups: [{ groupId: 102_000, name: "蓝色星辰" }],
  costume3dColors: [{ id: 1, name: "原版颜色" }],
})

test("a card page loads the 3D engine with the first preview, not before", async ({ page }) => {
  const state = await open(page, "/cards/1", { master: cardMaster({ group: "舞台服", color: "普通" }) })
  const costume = page.getByRole("button", { name: "3D 预览" })
  await expect(costume).toBeVisible({ timeout: 30_000 })
  await page.waitForLoadState("networkidle")
  expect(state.requested).toEqual([])

  await costume.click()
  await expect.poll(() => state.requested.some((url) => url.includes(ENGINE))).toBe(true)
  await expect.poll(() => state.requested.filter((url) => url.includes("/master/characters/")).map((url) => url.split("/").at(-1)), { timeout: 30_000 }).toEqual(["1.json"])
  await expect(page.getByRole("button", { name: "缩小" })).toBeVisible()
})

test("a card page names the costumes whose names the region's master leaves blank", async ({ page }) => {
  const state = await open(page, "/cards/1", { region: "cn", master: cardMaster({ group: "", color: "" }) })
  await expect(page.getByText("蓝色星辰")).toBeVisible({ timeout: 30_000 })
  await expect(page.getByText("原版颜色")).toBeVisible()
  expect(state.requested).toEqual([])
})
