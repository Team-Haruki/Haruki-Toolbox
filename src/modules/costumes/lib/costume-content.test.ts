import { afterEach, describe, expect, it } from "bun:test"
import { isAssetHostDown, resetAssetHostState } from "@/shared/sekai/asset-image-fallback"
import {
  acquireCostumeContent,
  resolveCostumeContentBaseUrl,
  showArchiveBackdrop,
  type CostumeContentLease,
} from "./costume-content"
import type {
  Haruki3DKernel,
  HarukiCostumeShopContent,
  HarukiOriginalAssetBundleElement,
} from "../vendor/haruki-3d-engine/haruki-3d-engine-costume-shop.js"

describe("resolveCostumeContentBaseUrl", () => {
  it("points the 3D kernel at the region's raw-bundle mirror on the chosen asset CDN", () => {
    expect(resolveCostumeContentBaseUrl("global", "jp", undefined)).toBe(
      "https://sekai-assets-haruki.seiunx.net/raw-bundles/jp/android/",
    )
    expect(resolveCostumeContentBaseUrl("china_cdn", "tw", undefined)).toBe(
      "https://sekai-assets-cn03-she01-cdn.haruki.seiunx.com/raw-bundles/tw/android/",
    )
  })

  it("takes another mirror root when one is configured", () => {
    expect(resolveCostumeContentBaseUrl("global", "kr", " http://localhost:4200/raw-bundles/ ")).toBe(
      "http://localhost:4200/raw-bundles/kr/android/",
    )
    expect(resolveCostumeContentBaseUrl("global", "jp", "  ")).toBe(
      "https://sekai-assets-haruki.seiunx.net/raw-bundles/jp/android/",
    )
  })
})

const china = "https://sekai-assets-cn03-she01-cdn.haruki.seiunx.com/raw-bundles/tw/android/"
const global = "https://sekai-assets-haruki.seiunx.net/raw-bundles/tw/android/"

const realFetch = globalThis.fetch
const leases: CostumeContentLease[] = []

/** A lease the test's end gives back at once. */
function acquire(baseUrl: string, idleMs = 0) {
  const lease = acquireCostumeContent(baseUrl, idleMs)
  leases.push(lease)
  return lease
}

const wait = (ms = 5) => new Promise((resolve) => setTimeout(resolve, ms))

afterEach(async () => {
  globalThis.fetch = realFetch
  resetAssetHostState()
  leases.splice(0).forEach((lease) => lease.release())
  await wait()
})

/** Mirrors by base URL: the version each is at, or how it fails. A path in `missing` is a 404 there. */
function serve(mirrors: Record<string, { version?: string; status?: number; missing?: string[] }>) {
  const requested: string[] = []
  globalThis.fetch = (async (input: string | URL | Request) => {
    const url = String(input instanceof Request ? input.url : input)
    requested.push(url)
    const [base, mirror] = Object.entries(mirrors).find(([root]) => url.startsWith(root)) ?? []
    const path = base != null ? url.slice(base.length) : ""
    if (!mirror || mirror.status || mirror.missing?.some((name) => path.startsWith(name))) {
      return new Response("", { status: mirror?.status ?? 404 })
    }
    return path === "current.json"
      ? Response.json({ catalog: `catalogs/${mirror.version}.msgpack` })
      : Response.json({ served: path })
  }) as typeof fetch
  return requested
}

const context = () => ({ version: "1", signal: new AbortController().signal })
const bundle = { bundleName: "shader/live", hash: "h", fileSize: 2 } as HarukiOriginalAssetBundleElement

/** Reads one file of each kind the engine asks a content for. */
async function readAll(content: HarukiCostumeShopContent) {
  const { assetBundleInfo } = content
  await (typeof assetBundleInfo === "function" ? assetBundleInfo(context()) : assetBundleInfo)
  await content.provideMasterData(3)
  await content.provideBundle(bundle, context())
}

const paths = (version: string) => [`catalogs/${version}.msgpack`, "master/characters/3.json", "bundles/shader/live.bundle?h=h"]

describe("acquireCostumeContent", () => {
  it("shares one content per mirror root and counts the bundles it downloads", async () => {
    const base = "https://shared.example/raw-bundles/jp/android/"
    const requested = serve({ [base]: { version: "1" } })
    const first = acquire(base)
    const second = acquire(base)
    const { content } = await first.open()
    expect((await second.open()).content).toBe(content)
    await readAll(content)
    expect(requested).toEqual(["current.json", ...paths("1")].map((path) => base + path))
    expect(second.tracker).toBe(first.tracker)
    expect(first.tracker.progressSince(0)).toEqual({ requested: 1, done: 1, bytesRequested: 2, bytesDone: 2, fraction: 1 })
  })

  it("does not keep a failed opening, so the next call asks again", async () => {
    const base = "https://flaky.example/raw-bundles/jp/android/"
    const requested = serve({ [base]: { status: 503 } })
    const lease = acquire(base)
    await expect(lease.open()).rejects.toThrow("HTTP 503")
    await expect(lease.open()).rejects.toThrow("HTTP 503")
    expect(requested).toHaveLength(2)
  })

  it("keeps the content a while after its last user, then opens it anew", async () => {
    const base = "https://idle.example/raw-bundles/jp/android/"
    const requested = serve({ [base]: { version: "1" } })
    const first = acquire(base, 20)
    const { content } = await first.open()
    first.release()
    const back = acquire(base, 20)
    expect((await back.open()).content).toBe(content)
    back.release()
    back.release()
    await wait(40)
    expect((await acquire(base).open()).content).not.toBe(content)
    expect(requested).toHaveLength(2)
    await expect(first.open()).rejects.toThrow("released")
  })

  it("drops an unused content as soon as another region's is in use", async () => {
    const jp = "https://regions.example/raw-bundles/jp/android/"
    const en = "https://regions.example/raw-bundles/en/android/"
    const requested = serve({ [jp]: { version: "1" }, [en]: { version: "1" } })
    const left = acquire(jp, 60_000)
    await left.open()
    const next = acquire(en, 60_000)
    left.release()
    await acquire(jp).open()
    expect(requested).toEqual([jp, jp].map((base) => `${base}current.json`))
    next.release()
  })

  it("starts over after renew, and repeats a read the old content failed", async () => {
    const base = "https://renewed.example/raw-bundles/jp/android/"
    serve({ [base]: { version: "1" } })
    const lease = acquire(base)
    const { content } = await lease.open()
    const seen: HarukiCostumeShopContent[] = []
    const read = lease.read(async (opened) => {
      seen.push(opened.content)
      if (opened.content === content) {
        lease.renew()
        throw new Error("the content was released")
      }
      return "read"
    })
    expect(await read).toBe("read")
    expect(seen).toHaveLength(2)
    await expect(lease.read(() => Promise.reject(new Error("no such role")))).rejects.toThrow("no such role")
  })
})

describe("the China route", () => {
  it.each([
    ["is down", { status: 503 }, true],
    ["does not have the mirror", {}, false],
  ])("opens the content on global when the China host %s", async (_, mirror, down) => {
    const requested = serve({ [china]: { missing: [""], ...mirror }, [global]: { version: "2" } })
    const { content } = await acquire(china).open()
    expect(isAssetHostDown(china)).toBe(down)
    resetAssetHostState()
    await readAll(content)
    // A content opened on global stays there: the China mirror may be a version behind.
    expect(requested).toEqual([`${china}current.json`, `${global}current.json`, ...paths("2").map((path) => global + path)])
  })

  it("keeps a mirror one version behind on its own version, taking what it lacks from global", async () => {
    const requested = serve({ [china]: { version: "1", missing: ["bundles/", "catalogs/", "master/"] }, [global]: { version: "2" } })
    await readAll((await acquire(china).open()).content)
    expect(requested).toEqual([`${china}current.json`, ...paths("1").flatMap((path) => [china + path, global + path])])
    expect(isAssetHostDown(china)).toBe(false)
  })

  it("reads every kind of file from global once the China host fails", async () => {
    serve({ [china]: { version: "1" }, [global]: { version: "1" } })
    const { content } = await acquire(china).open()
    const requested = serve({ [china]: { status: 502 }, [global]: { version: "1" } })
    await readAll(content)
    expect(requested).toEqual([china + paths("1")[0], ...paths("1").map((path) => global + path)])
  })

  it("ends in a clear error when both hosts lack the mirror", async () => {
    serve({})
    await expect(acquire(china).open()).rejects.toThrow(`${global}current.json: HTTP 404`)
  })
})

describe("showArchiveBackdrop", () => {
  function kernelFailing(bases: string[], content: HarukiCostumeShopContent) {
    const asked: (string | undefined)[] = []
    const kernel = {
      setBackground: async () => {
        asked.push(content.archiveBackgroundBaseUrl)
        if (bases.includes(content.archiveBackgroundBaseUrl ?? "")) {
          throw new Error("image")
        }
      },
    } as unknown as Haruki3DKernel
    return { asked, kernel }
  }

  it("takes the backdrop from the other route when the first one fails", async () => {
    const content = {} as HarukiCostumeShopContent
    const { asked, kernel } = kernelFailing([china], content)
    await showArchiveBackdrop(kernel, content, china)
    expect(asked).toEqual([china, global])
  })

  it("rejects when no route has it", async () => {
    const content = {} as HarukiCostumeShopContent
    const { asked, kernel } = kernelFailing([china, global], content)
    await expect(showArchiveBackdrop(kernel, content, china)).rejects.toThrow("image")
    expect(asked).toEqual([china, global])
  })
})
