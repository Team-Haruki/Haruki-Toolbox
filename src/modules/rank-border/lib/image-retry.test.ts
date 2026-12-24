import { afterAll, beforeAll, beforeEach, describe, expect, jest, test } from "bun:test"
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
const NAMES = ["HTMLImageElement", "SVGImageElement", "window", "fetch"] as const
const before = NAMES.map((name) => [name, Object.getOwnPropertyDescriptor(globalThis, name)] as const)

/** What the host answers when asked for a picture that failed. */
let hostStatus = 403
const probes: string[] = []
/** Lets the question to the host resolve, then runs what it scheduled. */
async function runRetries() {
  for (let i = 0; i < 5; i++) await Promise.resolve()
  jest.runAllTimers()
}

beforeEach(() => {
  hostStatus = 403
  probes.length = 0
})

beforeAll(() => {
  jest.useFakeTimers()
  globals.fetch = async (url: string) => {
    probes.push(url)
    return new Response(null, { status: hostStatus })
  }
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
  test("shows the PNG at once when the WebP copy fails, and retries the PNG with a delay", async () => {
    const image = new FakeImage(copy("a"))
    fail(image)
    expect(image.src).toBe(thumb("a"))
    expect(image.style.visibility).toBe("")

    fail(image)
    expect(image.style.visibility).toBe("hidden")
    await runRetries()
    expect(image.src.startsWith(`${thumb("a")}?`)).toBe(true)
    load(image)
    expect(image.style.visibility).toBe("")
  })

  test("a retry waiting for the picture before does not replace the new one", async () => {
    const loading = new FakeImage(thumb("a"))
    fail(loading)
    loading.src = copy("b") // the row now shows someone else
    await runRetries()
    expect(loading.src).toBe(copy("b"))

    const image = new FakeImage(thumb("a"))
    fail(image)
    image.src = copy("b")
    fail(image)
    await runRetries()
    expect(image.src).toBe(thumb("b"))
  })

  test("asks the host once and leaves a picture alone that does not exist", async () => {
    hostStatus = 404
    const image = new FakeImage(thumb("gone"))
    const sameInOtherRow = new FakeImage(thumb("gone"))
    fail(image)
    fail(sameInOtherRow)
    await runRetries()
    expect(probes).toEqual([thumb("gone")])
    expect([image.src, sameInOtherRow.src]).toEqual([thumb("gone"), thumb("gone")])
    expect(image.style.visibility).toBe("hidden")
  })

  test("retries again once the file has been added", async () => {
    hostStatus = 404
    const image = new FakeImage(thumb("new"))
    fail(image)
    await runRetries() // also runs out the minute the answer is kept
    hostStatus = 403
    const later = new FakeImage(thumb("new"))
    fail(later)
    await runRetries()
    expect(probes).toEqual([thumb("new"), thumb("new")])
    expect(later.src).toContain("hrk_image_retry=1-")
  })

  test("keeps retrying a refused picture without asking again", async () => {
    const image = new FakeImage(thumb("busy"))
    fail(image)
    await runRetries()
    const first = image.src
    expect(first).toContain("hrk_image_retry=1-")
    fail(image)
    await runRetries()
    expect(image.src).toContain("hrk_image_retry=2-")
    expect(probes).toEqual([thumb("busy")])
  })
})
