/**
 * The pictures in the static chart: the game's note skin and the song's
 * jacket. The engine only names them. `defineChartPictures` puts a plain shape
 * in place of each, so the chart is complete without a single request, and
 * `fillChartPictures` replaces the shapes as the files arrive.
 *
 * The files go in as `data:` URLs, not as addresses: a chart saved as a
 * picture may not refer to anything outside itself.
 */

import { fetchWithTimeout, readWhileArriving } from "@/lib/fetch-with-timeout"
import { AssetHttpError, shouldRetryAssetOnFallback } from "@/shared/sekai/asset-fallback"
import { markAssetHostDown, preferAssetHost, resolveAssetHostTwinUrl } from "@/shared/sekai/asset-image-fallback"
import { resolveSekaiGameAssetUrl } from "@/shared/sekai/data-sources"
import { pictureCopyUrl } from "@/shared/sekai/picture-copies"
import type { SekaiAssetEndpointPreference } from "@/shared/sekai/types"

/** The host given to the engine: it marks the pictures in what it draws. */
export const CHART_PICTURE_HOST = "chart-picture:"
const JACKET = "jacket"
/** The jacket's address for the engine, written like a note's. */
export const CHART_JACKET_ADDRESS = `${CHART_PICTURE_HOST}/${JACKET}.png`

const PICTURE_IMAGE = /<image href="chart-picture:\/(\w+)\.png"([^>]*)\/>/g
/** How long a picture may go without a new piece arriving. */
const PICTURE_TIMEOUT_MS = 15_000

/** The colours the dynamic chart draws its notes in. */
const COLORS = { tap: "#4ec3f7", hold: "#59d99d", critical: "#ffd54a", flick: "#f56aa4" } as const
/** By the number in `notes_0` … `notes_6`; from 4 on they are the flat trace notes. */
const NOTE_COLORS = [COLORS.critical, COLORS.hold, COLORS.tap, COLORS.flick, COLORS.hold, COLORS.critical, COLORS.flick]

/** Corners of the arrow in `notes_flick_arrow_*`, as shares of the picture's width and height. */
const ARROW_UP = [[0.5, 0.1], [0.92, 0.45], [0.92, 0.84], [0.5, 0.5], [0.08, 0.84], [0.08, 0.45]]
const ARROW_UPPER_LEFT = [[0.23, 0.06], [0.72, 0.22], [0.8, 0.48], [0.32, 0.3], [0.13, 0.84], [0.05, 0.56]]

function shape(width: number, height: number, content: string): string {
  // "none" lets the engine stretch the middle of a note, as it does with the file.
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" preserveAspectRatio="none">${content}</svg>`
  return `data:image/svg+xml,${encodeURIComponent(svg)}`
}

function polygon(points: readonly number[][], width: number, height: number, color: string): string {
  const corners = points.map(([x = 0, y = 0]) => `${Math.round(x * width)},${Math.round(y * height)}`).join(" ")
  return shape(width, height, `<polygon points="${corners}" fill="${color}" stroke="#fff" stroke-width="${width / 24}" stroke-linejoin="round"/>`)
}

/** What stands in for a picture: a plain shape in the note's colour, where the file has it. */
export function chartPictureShape(name: string): string {
  if (name === JACKET) {
    return shape(1, 1, `<rect width="1" height="1" fill="#444"/>`)
  }
  const note = /^notes_(\d)$/.exec(name)
  if (note) {
    const kind = Number(note[1])
    const [y, height] = kind < 4 ? [53, 80] : [73, 40]
    return shape(354, 186, `<rect x="57" y="${y}" width="240" height="${height}" rx="10" fill="${NOTE_COLORS[kind] ?? COLORS.tap}"/>`)
  }
  const color = name.includes("crtcl") ? COLORS.critical : name.includes("flick") ? COLORS.flick : COLORS.hold
  const arrow = /^notes_flick_arrow_(?:crtcl_)?(\d+)(_diagonal)?$/.exec(name)
  if (arrow) {
    // The wider the note, the flatter the arrow.
    const lanes = Number(arrow[1])
    return arrow[2]
      ? polygon(ARROW_UPPER_LEFT, 104 + 68 * lanes, 131 + 28 * lanes, color)
      : polygon(ARROW_UP, 84 + 59 * lanes, 137 + 20 * lanes, color)
  }
  return polygon([[0.5, 0.15], [0.85, 0.42], [0.5, 0.68], [0.15, 0.42]], 100, 100, color)
}

function pictureImage(name: string, attributes: string): string {
  return `<image data-picture="${name}" href="${chartPictureShape(name)}"${attributes}/>`
}

/**
 * Turns the names in the engine's SVG into pictures, with a plain shape in
 * each. The arrows and dots of a chart repeat a few files hundreds of times,
 * so each is defined once and used from there.
 */
export function defineChartPictures(svg: string): string {
  const definitions = Math.max(0, svg.indexOf("</defs>"))
  const shared = new Set<string>()
  const notes = svg.slice(definitions).replace(PICTURE_IMAGE, (_, name: string, attributes: string) => {
    shared.add(name)
    return `<use href="#chart-picture-${name}"${attributes}/>`
  })
  const symbols = Array.from(shared, (name) => (
    `<symbol id="chart-picture-${name}">${pictureImage(name, ` width="100%" height="100%"`)}</symbol>`
  ))
  return svg.slice(0, definitions).replace(PICTURE_IMAGE, (_, name: string, attributes: string) => pictureImage(name, attributes))
    + symbols.join("")
    + notes
}

/**
 * Where a note picture is: the skin every server uses, from the Japanese
 * files, the only ones sure to be complete. The seven note bodies were cut
 * from one sheet, the rest are files of their own.
 */
export function resolveChartNoteUrl(name: string, preference: SekaiAssetEndpointPreference): string {
  const file = /^notes_\d$/.test(name) ? `notes.assets/sprite/${name}.png` : `noteskin/${name}.png`
  return resolveSekaiGameAssetUrl("jp", `startapp/live/note/custom01/textures/${file}`, preference)
}

function toDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(reader.error ?? new Error("The picture could not be read"))
    reader.readAsDataURL(blob)
  })
}

function fetchPicture(url: string): Promise<string> {
  return fetchWithTimeout(url, { timeoutMs: PICTURE_TIMEOUT_MS }, async (response, restartLimit) => {
    const type = response.headers.get("content-type") ?? ""
    if (!response.ok || !type.startsWith("image/")) {
      throw new AssetHttpError(url, response.status)
    }
    return toDataUrl(new Blob([await readWhileArriving(response, restartLimit)], { type }))
  })
}

/**
 * The picture at `url` as a `data:` URL, or null. Unlike elsewhere a 404 also
 * asks the global host: the China host does not carry the note skin.
 */
export async function loadChartPicture(
  url: string,
  fetchImage: (url: string) => Promise<string> = fetchPicture,
): Promise<string | null> {
  const first = preferAssetHost(url)
  try {
    return await fetchImage(first)
  } catch (error) {
    const hostFailed = shouldRetryAssetOnFallback(error)
    if (hostFailed) {
      markAssetHostDown(first)
    }
    // `global` has every file there is: only when it fails is the chosen host asked after it.
    const second = first === url ? resolveAssetHostTwinUrl(url) : hostFailed ? url : null
    return second ? fetchImage(second).catch(() => null) : null
  }
}

async function loadJacket(url: string): Promise<string | null> {
  const copy = pictureCopyUrl(url)
  return (copy && await loadChartPicture(copy)) ?? loadChartPicture(url)
}

/** The skin's files by name, for every chart until the page is left. */
const noteFiles = new Map<string, Promise<string | null>>()

function loadNote(name: string, preference: SekaiAssetEndpointPreference): Promise<string | null> {
  const known = noteFiles.get(name)
  if (known) {
    return known
  }
  const file = loadChartPicture(resolveChartNoteUrl(name, preference))
  noteFiles.set(name, file)
  void file.then((data) => {
    if (data == null) {
      noteFiles.delete(name)
    }
  })
  return file
}

/**
 * Puts the files in place of the shapes, each as it arrives; one that does not
 * load leaves its shape. Resolves when none is still on its way.
 */
export async function fillChartPictures(
  svg: SVGSVGElement,
  { jacketUrl, preference }: { jacketUrl: string | null; preference: SekaiAssetEndpointPreference },
): Promise<void> {
  const images = Array.from(svg.querySelectorAll<SVGImageElement>("image[data-picture]"))
  const names = new Set(images.map((image) => image.dataset.picture ?? ""))
  await Promise.all(Array.from(names, async (name) => {
    const data = name === JACKET
      ? jacketUrl && await loadJacket(jacketUrl)
      : await loadNote(name, preference)
    if (data) {
      images.filter((image) => image.dataset.picture === name).forEach((image) => image.setAttribute("href", data))
    }
  }))
}
