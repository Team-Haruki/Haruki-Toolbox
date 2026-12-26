import { readFile } from "node:fs/promises"
import { expect, test } from "./test"

const CHINA = "sekai-assets-cn03-she01-cdn.haruki.seiunx.com"
const GLOBAL = "sekai-assets-haruki.seiunx.net"
const cors = { "access-control-allow-origin": "*" }

const files: Record<string, unknown> = {
  musics: [{ id: 1, title: "Smoke chart", publishedAt: 1_700_000_000_000, assetbundleName: "jacket_s_001" }],
  musicDifficulties: [{ id: 1, musicId: 1, musicDifficulty: "master", playLevel: 30, totalNoteCount: 3 }],
  musicVocals: [{ id: 1, musicId: 1, musicVocalType: "sekai", caption: "SEKAI", assetbundleName: "0001_01", characters: [] }],
}

/** A tap (`notes_2`) and a hold (`notes_1`). */
const CHART = "#BPM01: 120\n#00008: 01\n#00014: 14\n#000360: 13\n#001360: 23"

/** One magenta pixel: a colour the chart does not use. */
const MAGENTA = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGP4z/AfAAQAAf8iCjrwAAAAAElFTkSuQmCC", "base64")

/** Note pictures the global host has; the China host has none. */
const served = new Set<string>()
let chinaDown = false
/** Every host the page asked for anything, its own aside. */
const hosts = new Set<string>()
/** The hosts asked for the chart itself, in order. */
let chartHosts: string[] = []

test.beforeEach(async ({ page, baseURL }) => {
  served.clear()
  chinaDown = false
  hosts.clear()
  chartHosts = []
  // The China route, chosen by hand: otherwise the page measures the hosts and takes the one that answers.
  await page.addInitScript(() => localStorage.setItem("settings", JSON.stringify({
    locale: "zh-CN", preferredAssetEndpoint: "china_cdn", assetEndpointManuallySelected: true,
  })))
  const hashes = Object.fromEntries(
    Object.keys(files).map((name, index) => [index.toString(16).padStart(2, "0").repeat(32), name]),
  )
  await page.route("**/*", (route) => {
    const url = new URL(route.request().url())
    if (url.origin === baseURL) return route.continue()
    hosts.add(url.host)
    if (url.host === "sekai-api-cdn.haruki.seiunx.com") {
      const name = hashes[url.pathname.split("/").at(-1) ?? ""]
      const body = url.pathname.endsWith("/current")
        ? { dataVersion: "7.2.0", contentHash: "chart", files: Object.entries(hashes).map(([sha256, key]) => ({ name: `${key}.json`, sha256 })) }
        : name ? files[name] : []
      return route.fulfill({ contentType: "application/json", headers: cors, body: JSON.stringify(body) })
    }
    if (url.pathname.endsWith("/master.txt")) chartHosts.push(url.host)
    if ((url.host !== CHINA && url.host !== GLOBAL) || (chinaDown && url.host === CHINA)) return route.abort()
    if (url.pathname.endsWith("/master.txt")) return route.fulfill({ contentType: "text/plain", headers: cors, body: CHART })
    const note = /\/live\/note\/custom01\/.*\/(\w+)\.png$/.exec(url.pathname)?.[1]
    return note && url.host === GLOBAL && served.has(note)
      ? route.fulfill({ contentType: "image/png", headers: cors, body: MAGENTA })
      : route.fulfill({ status: 404, headers: cors, body: "" })
  })
})

test.afterEach(() => {
  expect([...hosts].filter((host) => !/[.-]haruki\.seiunx\.(com|net)$|^127\.0\.0\.1:/.test(host))).toEqual([])
})

test("the static chart shows the skin's pictures, shapes for the missing ones, and saves both", async ({ page }) => {
  served.add("notes_2")
  await page.addInitScript(() => {
    const drawImage = CanvasRenderingContext2D.prototype.drawImage
    CanvasRenderingContext2D.prototype.drawImage = function (...args: unknown[]) {
      document.documentElement.dataset.smoothing = this.imageSmoothingQuality
      Reflect.apply(drawImage, this, args)
    }
  })

  await page.goto("/music/1?region=jp")
  await page.getByRole("tab", { name: "静态" }).click({ timeout: 20_000 })
  const picture = (name: string) => page.getByTestId("chart-static").locator(`image[data-picture="${name}"]`).first()
  await expect(picture("notes_2")).toHaveAttribute("href", /^data:image\/png;base64,/)
  await expect(picture("notes_1")).toHaveAttribute("href", /^data:image\/svg\+xml,/)
  await expect(picture("jacket")).toHaveAttribute("href", /^data:image\/svg\+xml,/)

  const downloading = page.waitForEvent("download")
  await page.getByRole("button", { name: "保存图片" }).click()
  const download = await downloading
  expect(download.suggestedFilename()).toBe("chart_0001_master.png")
  // Chromium draws the same either way; in Safari the pictures are jagged without it.
  await expect(page.locator("html")).toHaveAttribute("data-smoothing", "high")

  const saved = await readFile(await download.path(), "base64")
  const colors = await page.evaluate(async (data) => {
    const image = new Image()
    image.src = `data:image/png;base64,${data}`
    await image.decode()
    const canvas = document.createElement("canvas")
    canvas.width = image.width
    canvas.height = image.height
    const context = canvas.getContext("2d")!
    context.drawImage(image, 0, 0)
    const { data: pixels } = context.getImageData(0, 0, canvas.width, canvas.height)
    const count = (red: number, green: number, blue: number) => {
      let found = 0
      for (let i = 0; i < pixels.length; i += 4) {
        if (pixels[i] === red && pixels[i + 1] === green && pixels[i + 2] === blue) found += 1
      }
      return found
    }
    return { picture: count(255, 0, 255), shape: count(0x59, 0xd9, 0x9d) }
  }, saved)
  expect(colors.picture).toBeGreaterThan(100)
  expect(colors.shape).toBeGreaterThan(100)
})

test("the static chart loads from the global host while the China host is down", async ({ page }) => {
  served.add("notes_2")
  chinaDown = true
  await page.goto("/music/1?region=jp")
  await page.getByRole("tab", { name: "静态" }).click({ timeout: 20_000 })
  await expect(page.getByTestId("chart-static").locator('image[data-picture="notes_2"]').first())
    .toHaveAttribute("href", /^data:image\/png;base64,/)
  expect(chartHosts[0]).toBe(CHINA)
  expect(chartHosts).toContain(GLOBAL)
})

test("a chart keeps nothing but its drawing, should the engine ever miss a name", async ({ page }) => {
  await page.goto("/about")
  const kept = await page.evaluate(`(async () => {
    const { parseChartSvg } = await import("/src/modules/music-library/lib/chart-markup.ts")
    window.ran = []
    const chart = parseChartSvg(\`<svg xmlns="http://www.w3.org/2000/svg" width="10" height="20" onload="ran.push('svg')">
      <defs><style>.title{fill:#fff}</style><symbol id="note"><image href="data:image/png;base64,AAAA" width="1"/></symbol></defs>
      <use href="#note"/><use href="https://other.example/a.svg#x"/>
      <image href="https://other.example/a.png" onerror="ran.push('image')"/>
      <a href="javascript:ran.push('link')"><rect width="1" height="1"/></a>
      <set attributeName="onmouseover" to="ran.push('set')"/>
      <foreignObject><img src="x" onerror="ran.push('html')"></foreignObject>
      <script>ran.push('script')</script>
      <text class="title">Song &amp; Dance</text>
    </svg><img src="x" onerror="ran.push('after')">\`)
    document.body.append(chart)
    await new Promise((resolve) => setTimeout(resolve, 200))
    return { markup: chart.outerHTML.replace(/>\\s+</g, "><"), ran: window.ran }
  })()`)
  expect(kept).toEqual({
    ran: [],
    markup: '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="20"><defs><style>.title{fill:#fff}</style><symbol id="note"><image href="data:image/png;base64,AAAA" width="1"></image></symbol></defs>'
      + '<use href="#note"></use><use></use><image></image><text class="title">Song &amp; Dance</text></svg>',
  })
})
