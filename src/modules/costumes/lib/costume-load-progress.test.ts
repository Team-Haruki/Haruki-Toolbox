import { describe, expect, it } from "bun:test"
import type {
  HarukiCostumeShopContent,
  HarukiOriginalAssetBundleElement,
} from "../vendor/haruki-3d-engine/haruki-3d-engine-costume-shop.js"
import { BundleLoadTracker, formatMegabytes, trackBundleLoads } from "./costume-load-progress"

const bundle = (bundleName: string, fileSize: number) => ({ bundleName, fileSize }) as HarukiOriginalAssetBundleElement
const context = () => ({ version: "1", signal: new AbortController().signal })

function content(provide: HarukiCostumeShopContent["provideBundle"]): HarukiCostumeShopContent {
  return { assetBundleInfo: "catalog", provideBundle: provide, provideMasterData: () => ({}) as never }
}

describe("trackBundleLoads", () => {
  it("fetches the bundles a content names by URL and counts each download", async () => {
    const tracker = new BundleLoadTracker()
    const seen: number[] = []
    tracker.subscribe(() => seen.push(tracker.progressSince(0).done))
    const fetched: string[] = []
    const tracked = trackBundleLoads(
      content((b) => `https://cdn.example/${b.bundleName}.bundle`),
      tracker,
      undefined,
      async (input) => {
        fetched.push(input)
        return new Response(new Uint8Array([1, 2, 3]))
      },
    )

    const bytes = await tracked.provideBundle(bundle("shader/live", 3), context())
    expect(new Uint8Array(bytes as ArrayBuffer)).toEqual(new Uint8Array([1, 2, 3]))
    expect(fetched).toEqual(["https://cdn.example/shader/live.bundle"])
    expect(tracker.progressSince(0)).toEqual({ requested: 1, done: 1, bytesRequested: 3, bytesDone: 3, fraction: 1 })
    expect(seen).toEqual([0, 1])
    expect(tracked.assetBundleInfo).toBe("catalog")
  })

  it("passes bytes through uncounted and still finishes a failed download", async () => {
    const tracker = new BundleLoadTracker()
    const raw = new Uint8Array([9])
    const passthrough = trackBundleLoads(content(() => raw), tracker, undefined, async () => {
      throw new Error("not fetched")
    })
    expect(await passthrough.provideBundle(bundle("a", 1), context())).toBe(raw)
    expect(tracker.progressSince(0).requested).toBe(0)

    const failing = trackBundleLoads(content(() => "https://cdn.example/b.bundle"), tracker, undefined, async () =>
      new Response("missing", { status: 404 }),
    )
    await expect(failing.provideBundle(bundle("b", 5), context())).rejects.toThrow("HTTP 404")
    expect(tracker.progressSince(0)).toEqual({ requested: 1, done: 1, bytesRequested: 5, bytesDone: 5, fraction: 1 })
  })

  it("reads a bundle's smaller copy, and the plain one when there is none or it is no bundle", async () => {
    const plain = "https://cdn.example/a.bundle"
    const packed = "https://cdn.example/packed/a.bundle.br"
    const unity = new TextEncoder().encode("UnityFS and more")
    for (const [answer, asked] of [
      [() => new Response(unity), [packed]],
      [() => new Response("", { status: 404 }), [packed, plain]],
      [() => new Response("Unity"), [packed, plain]],
      [() => new Response(new Uint8Array([0x8b, 1, 2, 3, 4, 5, 6, 7])), [packed, plain]],
      [() => Promise.reject(new TypeError("Failed to fetch")), [packed, plain]],
    ] as const) {
      const tracker = new BundleLoadTracker()
      const fetched: string[] = []
      const tracked = trackBundleLoads(content(() => plain), tracker, () => packed, async (input) => {
        fetched.push(input)
        return input === packed ? answer() : new Response("plain")
      })
      const bytes = await tracked.provideBundle(bundle("a", 4), context())
      expect(new TextDecoder().decode(bytes as ArrayBuffer)).toBe(asked.length === 1 ? "UnityFS and more" : "plain")
      expect(fetched).toEqual([...asked])
      expect(tracker.progressSince(0)).toEqual({ requested: 1, done: 1, bytesRequested: 4, bytesDone: 4, fraction: 1 })
    }
  })

  it("asks for nothing more once the load was given up", async () => {
    const fetched: string[] = []
    const controller = new AbortController()
    const tracked = trackBundleLoads(content(() => "https://cdn.example/a.bundle"), new BundleLoadTracker(), () => "https://cdn.example/a.br", async (input) => {
      fetched.push(input)
      controller.abort()
      throw new DOMException("aborted", "AbortError")
    })
    await expect(tracked.provideBundle(bundle("a", 4), { version: "1", signal: controller.signal })).rejects.toThrow("aborted")
    expect(fetched).toEqual(["https://cdn.example/a.br"])
  })

  it("stops telling a listener once it unsubscribes", () => {
    const tracker = new BundleLoadTracker()
    let calls = 0
    const stop = tracker.subscribe(() => {
      calls += 1
    })
    const id = tracker.begin(1)
    stop()
    tracker.finish(id)
    expect(calls).toBe(1)
  })
})

describe("BundleLoadTracker.progressSince", () => {
  it("counts only the requests made since the mark, by bytes when sizes are known", () => {
    const tracker = new BundleLoadTracker()
    const earlier = tracker.begin(100)
    const mark = tracker.mark()
    expect(tracker.progressSince(mark).fraction).toBeNull()
    const own = tracker.begin(10)
    tracker.begin(30)
    // A download of the earlier load finishing now does not advance this one.
    tracker.finish(earlier)
    expect(tracker.progressSince(mark)).toEqual({ requested: 2, done: 0, bytesRequested: 40, bytesDone: 0, fraction: 0 })
    tracker.finish(own)
    tracker.finish(own)
    expect(tracker.progressSince(mark)).toEqual({ requested: 2, done: 1, bytesRequested: 40, bytesDone: 10, fraction: 0.25 })
  })

  it("goes by bundles when the catalog gives no sizes", () => {
    const tracker = new BundleLoadTracker()
    tracker.finish(tracker.begin(0))
    tracker.begin(0)
    expect(tracker.progressSince(0).fraction).toBe(0.5)
  })
})

describe("formatMegabytes", () => {
  it("shows one decimal", () => {
    expect(formatMegabytes(0)).toBe("0.0")
    expect(formatMegabytes(1536 * 1024)).toBe("1.5")
  })
})
