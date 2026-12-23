import { afterAll, beforeAll, describe, expect, jest, test } from "bun:test"
import { hideBrokenImage, resetRecoveredImage } from "./image-retry"

const ROOT = "https://sekai-assets-haruki.seiunx.net"
const thumb = (name: string) => `${ROOT}/jp-assets/startapp/thumbnail/chara/${name}.png`
const copy = (name: string) => `${ROOT}/webp/jp-assets/startapp/thumbnail/chara/${name}.webp`

/** What the handlers use of an `<img>`. */
class FakeImage {
  style = { visibility: "" }
  isConnected = true
  private attributes = new Map<string, string>()
  constructor(src: string) { this.src = src }
  get src() { return this.attributes.get("src") ?? "" }
  set src(value: string) { this.attributes.set("src", value) }
  getAttribute(name: string) { return this.attributes.get(name) ?? null }
  setAttribute(name: string, value: string) { this.attributes.set(name, value) }
  removeAttribute(name: string) { this.attributes.delete(name) }
}

const globals = globalThis as unknown as Record<string, unknown>
const NAMES = ["HTMLImageElement", "SVGImageElement", "window"] as const
const before = NAMES.map((name) => [name, Object.getOwnPropertyDescriptor(globalThis, name)] as const)

beforeAll(() => {
  jest.useFakeTimers()
  globals.HTMLImageElement = FakeImage
  globals.SVGImageElement = class {}
  globals.window = { setTimeout: (run: () => void, ms: number) => setTimeout(run, ms), location: { href: "https://haruki.seiunx.com/" } }
})

afterAll(() => {
  jest.useRealTimers()
  for (const [name, descriptor] of before) {
    if (descriptor) Object.defineProperty(globalThis, name, descriptor)
    else delete globals[name]
  }
})

const fail = (image: FakeImage) => hideBrokenImage({ target: image } as unknown as Event)
const load = (image: FakeImage) => resetRecoveredImage({ target: image } as unknown as Event)

describe("hideBrokenImage", () => {
  test("shows the PNG at once when the WebP copy fails, and retries the PNG with a delay", () => {
    const image = new FakeImage(copy("a"))
    fail(image)
    expect(image.src).toBe(thumb("a"))
    expect(image.style.visibility).toBe("")

    fail(image)
    expect(image.style.visibility).toBe("hidden")
    jest.runAllTimers()
    expect(image.src.startsWith(`${thumb("a")}?`)).toBe(true)
    load(image)
    expect(image.style.visibility).toBe("")
  })

  test("a retry waiting for the picture before does not replace the new one", () => {
    const loading = new FakeImage(thumb("a"))
    fail(loading)
    loading.src = copy("b") // the row now shows someone else
    jest.runAllTimers()
    expect(loading.src).toBe(copy("b"))

    const image = new FakeImage(thumb("a"))
    fail(image)
    image.src = copy("b")
    fail(image)
    jest.runAllTimers()
    expect(image.src).toBe(thumb("b"))
  })
})
