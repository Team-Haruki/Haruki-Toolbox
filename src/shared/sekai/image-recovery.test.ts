import { afterEach, beforeEach, describe, expect, it, jest } from "bun:test"
import { resetAssetHostState } from "./asset-image-fallback"
import { appendImageRetryParam, handleSekaiImageError, IMAGE_RETRY_DELAYS_MS, resolveImageRetryDelayMs } from "./image-recovery"

describe("appendImageRetryParam", () => {
  it("appends the retry marker with the right separator", () => {
    expect(appendImageRetryParam("https://a.example/x.png", 1)).toBe("https://a.example/x.png?_retry=1")
    expect(appendImageRetryParam("https://a.example/x.png?v=2", 3)).toBe("https://a.example/x.png?v=2&_retry=3")
  })
})

describe("resolveImageRetryDelayMs", () => {
  it("backs off quickly first, then waits out a WAF burst before giving up", () => {
    expect(IMAGE_RETRY_DELAYS_MS.length).toBeGreaterThanOrEqual(4)
    expect(resolveImageRetryDelayMs(1)).toBe(800)
    expect(resolveImageRetryDelayMs(2)).toBe(1600)
    expect(resolveImageRetryDelayMs(3)).toBe(5000)
    expect(resolveImageRetryDelayMs(4)).toBe(15000)
    expect(resolveImageRetryDelayMs(5)).toBeNull()
    expect(resolveImageRetryDelayMs(0)).toBeNull()
  })

  it("is strictly increasing", () => {
    for (let index = 1; index < IMAGE_RETRY_DELAYS_MS.length; index += 1) {
      expect(IMAGE_RETRY_DELAYS_MS[index]).toBeGreaterThan(IMAGE_RETRY_DELAYS_MS[index - 1])
    }
  })
})

describe("handleSekaiImageError", () => {
  const ROOT = "https://sekai-assets-haruki.seiunx.net"
  const realFetch = globalThis.fetch
  let hostStatus = 404
  let questions = 0

  beforeEach(() => {
    jest.useFakeTimers()
    resetAssetHostState()
    questions = 0
    globalThis.fetch = (async () => (questions++, new Response(null, { status: hostStatus }))) as unknown as typeof fetch
  })
  afterEach(() => {
    jest.useRealTimers()
    globalThis.fetch = realFetch
  })

  function picture(src: string, crossOrigin: string | null = "anonymous") {
    const image = { src, crossOrigin, isConnected: true, dataset: {} as DOMStringMap }
    let gone = 0
    return {
      image,
      gone: () => gone,
      fail: (sourceUrl: string, fallbackUrl?: string) =>
        handleSekaiImageError({ target: image } as unknown as Event, sourceUrl, fallbackUrl, () => gone++),
    }
  }
  const settle = async () => {
    for (let i = 0; i < 8; i++) await Promise.resolve()
  }

  it("gives a failed WebP copy up for its PNG at once, then recovers the PNG as usual", () => {
    const png = `${ROOT}/jp-assets/startapp/thumbnail/chara/a.png`
    const { image, fail, gone } = picture(`${ROOT}/webp/jp-assets/startapp/thumbnail/chara/a.webp`)

    fail(png, "/b.png")
    expect(image).toMatchObject({ src: png, crossOrigin: "anonymous", dataset: {} })
    fail(png, "/b.png")
    expect(image.src).toBe("/b.png")
    expect(gone()).toBe(0)
  })

  it("asks each host in the mode it allows", () => {
    const assetUrl = `${ROOT}/jp-assets/a.png`
    const hostedUrl = "https://images.haruki.seiunx.com/sekai-toolbox/a.png"
    const { image, fail } = picture(hostedUrl, null)

    fail(hostedUrl, assetUrl)
    expect(image).toMatchObject({ src: assetUrl, crossOrigin: "anonymous" })
    fail(assetUrl, hostedUrl)
    expect(image).toMatchObject({ src: hostedUrl, crossOrigin: null })
  })

  it("does not retry a picture that does not exist", async () => {
    hostStatus = 404
    const png = `${ROOT}/jp-assets/missing.png`
    const [first, second] = [picture(png), picture(png)]
    first.fail(png)
    second.fail(png)
    await settle()
    expect([first.gone(), second.gone(), questions]).toEqual([1, 1, 1])
    jest.advanceTimersByTime(30_000)
    expect(first.image.src).toBe(png)
  })

  it("retries a refused picture until the schedule is used up, asking the host once", async () => {
    hostStatus = 403
    const png = `${ROOT}/jp-assets/refused.png`
    const { image, fail, gone } = picture(png)
    for (const [index, delay] of IMAGE_RETRY_DELAYS_MS.entries()) {
      fail(png)
      await settle()
      jest.advanceTimersByTime(delay)
      expect(image.src).toBe(`${png}?_retry=${index + 1}`)
    }
    expect(gone()).toBe(0)
    fail(png)
    expect([gone(), questions]).toEqual([1, 1])
  })

  it("leaves an image alone that shows another picture by the time the host answers", async () => {
    hostStatus = 404
    const png = `${ROOT}/jp-assets/before.png`
    const { image, fail, gone } = picture(png)
    fail(png)
    image.src = `${ROOT}/jp-assets/after.png`
    await settle()
    expect(gone()).toBe(0)
  })
})
