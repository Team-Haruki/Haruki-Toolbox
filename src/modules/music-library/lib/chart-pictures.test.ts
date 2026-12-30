import { afterEach, describe, expect, test } from "bun:test"
import { AssetHttpError } from "@/shared/sekai/asset-fallback"
import { isAssetHostDown, resetAssetHostState } from "@/shared/sekai/asset-image-fallback"
import { SEKAI_ASSET_ENDPOINT_ROOTS } from "@/shared/sekai/data-sources"
import { chartPictureShape, defineChartPictures, loadChartPicture, resolveChartNoteUrl } from "./chart-pictures"
import { renderChartSvg } from "./chart-preview"

const CN = SEKAI_ASSET_ENDPOINT_ROOTS.china_cdn
const GLOBAL = SEKAI_ASSET_ENDPOINT_ROOTS.global

/** What the asset host has of the skin (checked 2026-12-22). */
const NOTE_FILES = [
  ...[0, 1, 2, 3, 4, 5, 6].map((kind) => `notes_${kind}`),
  "notes_long_among", "notes_long_among_crtcl",
  "notes_friction_among_long", "notes_friction_among_flick", "notes_friction_among_crtcl",
  ...["", "crtcl_"].flatMap((critical) => [1, 2, 3, 4, 5, 6].flatMap((lanes) => (
    ["", "_diagonal"].map((diagonal) => `notes_flick_arrow_${critical}0${lanes}${diagonal}`)
  ))),
]

/** A chart with every kind of note: taps, traces, holds and flicks of each width, plain and critical. */
function everyNote(): string {
  const lines = ["#BPM01: 120", "#00008: 01"]
  const bar = (index: number) => String(index).padStart(3, "0")
  let at = 0
  for (const tap of [1, 2]) {
    for (const width of [1, 2, 3, 4, 5, 6]) {
      for (const direction of [1, 3, 4]) {
        lines.push(`#${bar(at)}12: ${tap}${width}`, `#${bar(at)}52: ${direction}${width}`)
        at += 1
      }
    }
    lines.push(`#${bar(at)}12: ${tap}3`, `#${bar(at)}18: ${tap + 4}3`)
    at += 1
    // A hold with a dot in the middle; a tap on its head makes it critical.
    lines.push(`#${bar(at)}320: 13003323`, ...(tap === 2 ? [`#${bar(at)}12: 23000000`] : []))
    at += 1
  }
  lines.push(`#${bar(at)}12: 53`, `#${bar(at)}52: 13`)
  return lines.join("\n")
}

afterEach(() => resetAssetHostState())

describe("defineChartPictures", () => {
  test("the engine asks for the files of the skin and nothing else", async () => {
    const svg = await renderChartSvg({ sus: everyNote(), title: "Every note" })
    const names = new Set(Array.from(svg.matchAll(/data-picture="(\w+)"/g), (match) => match[1]!))
    expect([...names].sort()).toEqual(["jacket", ...NOTE_FILES].sort())
    expect(svg).not.toContain("chart-picture:")
  })

  test("a chart loads nothing by itself", async () => {
    const svg = await renderChartSvg({ sus: everyNote() })
    const addresses = Array.from(svg.matchAll(/href="([^"]*)"/g), (match) => match[1]!)
    expect(addresses.filter((address) => !address.startsWith("#") && !address.startsWith("data:image/svg+xml,"))).toEqual([])
  })

  test("a repeated picture is defined once and keeps the place of each note", () => {
    const arrow = `<image href="chart-picture:/notes_flick_arrow_03_diagonal.png" x="4" y="5" width="40" height="40"`
    const svg = defineChartPictures(`<svg><defs><symbol id="notes-1"><image href="chart-picture:/notes_1.png" x="-3"/></symbol></defs>${arrow}/>${arrow} transform="scale(-1, 1)"/></svg>`)
    expect(svg.match(/<symbol id="chart-picture-notes_flick_arrow_03_diagonal">/g)).toHaveLength(1)
    expect(svg.indexOf("chart-picture-")).toBeLessThan(svg.indexOf("</defs>"))
    expect(svg).toContain(`<use href="#chart-picture-notes_flick_arrow_03_diagonal" x="4" y="5" width="40" height="40"/>`)
    expect(svg).toContain(`<use href="#chart-picture-notes_flick_arrow_03_diagonal" x="4" y="5" width="40" height="40" transform="scale(-1, 1)"/>`)
    expect(svg).toContain(`<image data-picture="notes_1" href="${chartPictureShape("notes_1")}" x="-3"/>`)
  })
})

describe("chartPictureShape", () => {
  test("keeps the colour of the note", () => {
    const color = (name: string) => /fill="(#\w+)"/.exec(decodeURIComponent(chartPictureShape(name)))?.[1]
    expect(new Set(["notes_0", "notes_5", "notes_long_among_crtcl", "notes_friction_among_crtcl", "notes_flick_arrow_crtcl_02"].map(color)).size).toBe(1)
    expect(new Set(["notes_3", "notes_6", "notes_friction_among_flick", "notes_flick_arrow_06_diagonal"].map(color)).size).toBe(1)
    expect(new Set(["notes_1", "notes_4", "notes_long_among", "notes_friction_among_long"].map(color)).size).toBe(1)
    expect(new Set(["notes_0", "notes_1", "notes_2", "notes_3"].map(color)).size).toBe(4)
  })
})

describe("resolveChartNoteUrl", () => {
  test("follows the asset route", () => {
    expect(resolveChartNoteUrl("notes_4", "global"))
      .toBe(`${GLOBAL}/jp-assets/startapp/live/note/custom01/textures/notes.assets/sprite/notes_4.png`)
    expect(resolveChartNoteUrl("notes_flick_arrow_crtcl_02_diagonal", "china_cdn"))
      .toBe(`${CN}/jp-assets/startapp/live/note/custom01/textures/noteskin/notes_flick_arrow_crtcl_02_diagonal.png`)
  })
})

describe("loadChartPicture", () => {
  const url = resolveChartNoteUrl("notes_1", "china_cdn")
  const twin = resolveChartNoteUrl("notes_1", "global")

  /** Answers per address; an address without one fails like a missing file. */
  function host(answers: Record<string, string | Error>) {
    const asked: string[] = []
    const fetchImage = async (address: string) => {
      asked.push(address)
      const answer = answers[address] ?? new AssetHttpError(address, 404)
      if (answer instanceof Error) {
        throw answer
      }
      return answer
    }
    return { asked, fetchImage }
  }

  test("asks the global host for a file the chosen one does not have", async () => {
    const { asked, fetchImage } = host({ [twin]: "data:image/png;base64,AA==" })
    expect(await loadChartPicture(url, fetchImage)).toBe("data:image/png;base64,AA==")
    expect(asked).toEqual([url, twin])
    expect(isAssetHostDown(url)).toBe(false)
  })

  test("leaves a host alone for a while after it failed", async () => {
    const { asked, fetchImage } = host({ [url]: new TypeError("Failed to fetch"), [twin]: "data:image/png;base64,AA==" })
    await loadChartPicture(url, fetchImage)
    expect(isAssetHostDown(url)).toBe(true)
    await loadChartPicture(url, fetchImage)
    expect(asked).toEqual([url, twin, twin])
  })

  test("asks the chosen host again when the global one fails, not when it lacks the file", async () => {
    await loadChartPicture(url, host({ [url]: new TypeError("Failed to fetch"), [twin]: "data:image/png;base64,AA==" }).fetchImage)
    const failing = host({ [url]: "data:image/png;base64,AQ==", [twin]: new TypeError("Failed to fetch") })
    expect(await loadChartPicture(url, failing.fetchImage)).toBe("data:image/png;base64,AQ==")
    expect(failing.asked).toEqual([twin, url])
    const lacking = host({ [url]: "data:image/png;base64,AQ==" })
    expect(await loadChartPicture(url, lacking.fetchImage)).toBeNull()
    expect(lacking.asked).toEqual([twin])
  })

  test("is null when no host has the file", async () => {
    expect(await loadChartPicture(url, host({}).fetchImage)).toBeNull()
    expect(await loadChartPicture(twin, host({}).fetchImage)).toBeNull()
  })
})
