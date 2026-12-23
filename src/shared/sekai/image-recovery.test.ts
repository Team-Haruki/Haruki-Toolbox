import { describe, expect, it } from "bun:test"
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
  it("gives a failed WebP copy up for its PNG at once, then recovers the PNG as usual", () => {
    const root = "https://sekai-assets-haruki.seiunx.net"
    const png = `${root}/jp-assets/startapp/thumbnail/chara/a.png`
    const image = { src: `${root}/webp/jp-assets/startapp/thumbnail/chara/a.webp`, crossOrigin: "anonymous" as string | null, dataset: {} as DOMStringMap }
    const event = { target: image } as unknown as Event

    expect(handleSekaiImageError(event, png, "/b.png")).toBe(true)
    expect(image).toMatchObject({ src: png, crossOrigin: "anonymous", dataset: {} })
    expect(handleSekaiImageError(event, png, "/b.png")).toBe(true)
    expect(image.src).toBe("/b.png")
  })

  it("asks each host in the mode it allows", () => {
    const assetUrl = "https://sekai-assets-haruki.seiunx.net/jp-assets/a.png"
    const hostedUrl = "https://images.haruki.seiunx.com/sekai-toolbox/a.png"
    const image = { src: hostedUrl, crossOrigin: null as string | null, dataset: {} as DOMStringMap }
    const failed = (sourceUrl: string, fallbackUrl: string) =>
      handleSekaiImageError({ target: image } as unknown as Event, sourceUrl, fallbackUrl)

    expect(failed(hostedUrl, assetUrl)).toBe(true)
    expect(image).toMatchObject({ src: assetUrl, crossOrigin: "anonymous" })
    expect(failed(assetUrl, hostedUrl)).toBe(true)
    expect(image).toMatchObject({ src: hostedUrl, crossOrigin: null })
  })
})
