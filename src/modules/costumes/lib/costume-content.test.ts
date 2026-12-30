import { afterEach, beforeEach, describe, expect, it } from "bun:test"
import { TranslatedError } from "@/lib/translated-error"
import { isAssetHostDown, markAssetHostDown, resetAssetHostState } from "@/shared/sekai/asset-image-fallback"
import {
  acquireCostumeContent,
  explainEngineError,
  resolveCostumeContentBaseUrl,
  showArchiveBackdrop,
  type CostumeContentLease,
} from "./costume-content"
import type {
  Haruki3DKernel,
  HarukiCostumeShopContent,
  HarukiOriginalAssetBundleElement,
} from "../vendor/haruki-3d-engine/haruki-3d-engine-costume-shop.js"

const ROOT = "VITE_HARUKI_COSTUME3D_CONTENT_ROOT"

// import.meta.env is process.env under bun: a developer's own mirror root stays out of the tests.
beforeEach(() => {
  delete process.env[ROOT]
})

describe("resolveCostumeContentBaseUrl", () => {
  it("points the 3D kernel at the region's raw-bundle mirror on the chosen asset CDN", () => {
    expect(resolveCostumeContentBaseUrl("global", "jp")).toBe(
      "https://sekai-assets-haruki.seiunx.net/raw-bundles/jp/android/",
    )
    expect(resolveCostumeContentBaseUrl("china_cdn", "tw")).toBe(
      "https://sekai-assets-cn03-she01-cdn.haruki.seiunx.com/raw-bundles/tw/android/",
    )
  })

  it("takes another mirror root when one is configured", () => {
    process.env[ROOT] = " http://localhost:4200/raw-bundles/ "
    expect(resolveCostumeContentBaseUrl("global", "kr")).toBe(
      "http://localhost:4200/raw-bundles/kr/android/",
    )
    process.env[ROOT] = "  "
    expect(resolveCostumeContentBaseUrl("global", "jp")).toBe(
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

type Mirror = {
  version?: string
  status?: number
  missing?: string[]
  /** More of its `current.json`. */
  current?: Record<string, unknown>
  /** Files with a content of their own, by path. */
  files?: Record<string, unknown>
}

/** Mirrors by base URL: the version each is at, or how it fails. A path in `missing` is a 404 there. */
function serve(mirrors: Record<string, Mirror>, cacheModes: (RequestCache | undefined)[] = []) {
  const requested: string[] = []
  globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input instanceof Request ? input.url : input)
    requested.push(url)
    if (url.endsWith("current.json")) {
      cacheModes.push(init?.cache)
    }
    const [base, mirror] = Object.entries(mirrors).find(([root]) => url.startsWith(root)) ?? []
    const path = base != null ? url.slice(base.length) : ""
    if (!mirror || mirror.status || mirror.missing?.some((name) => path.startsWith(name))) {
      return new Response("", { status: mirror?.status ?? 404 })
    }
    return path === "current.json"
      ? Response.json({ catalog: `catalogs/${mirror.version}.msgpack`, ...mirror.current })
      : Response.json(mirror.files?.[path] ?? { served: path })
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

/** What opening version 1 of a mirror asks for: the catalog is started on before the engine wants it. */
const opening = ["current.json", "catalogs/1.msgpack"]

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

  it("reads the catalog once although it is asked for early, and again after that download failed", async () => {
    const base = "https://early.example/raw-bundles/jp/android/"
    const requested = serve({ [base]: { version: "1", missing: ["catalogs/"] } })
    const { content } = await acquire(base).open()
    await expect(readAll(content)).rejects.toThrow("HTTP 404")
    expect(requested).toEqual(opening.map((file) => base + file))
    const again = serve({ [base]: { version: "1" } })
    await readAll(content)
    expect(again).toEqual(paths("1").map((path) => base + path))
  })

  it("ends the early catalog download with the signal of the one who took it", async () => {
    const base = "https://aborted.example/raw-bundles/jp/android/"
    serve({ [base]: { version: "1" } })
    const answer = globalThis.fetch
    let ended = 0
    globalThis.fetch = (async (input: string, init?: RequestInit) => (
      input.includes("catalogs/")
        ? new Promise<Response>((_, reject) => {
          init?.signal?.addEventListener("abort", () => {
            ended += 1
            reject(new DOMException("aborted", "AbortError"))
          })
        })
        : answer(input, init)
    )) as typeof fetch
    const { assetBundleInfo } = (await acquire(base).open()).content
    const taker = new AbortController()
    const reading = typeof assetBundleInfo === "function"
      ? Promise.resolve(assetBundleInfo({ version: "1", signal: taker.signal }))
      : Promise.resolve(assetBundleInfo)
    taker.abort()
    await expect(reading).rejects.toThrow()
    expect(ended).toBe(1)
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
    expect(requested).toEqual([opening, opening].flatMap((files) => files.map((file) => base + file)))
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
    expect(requested).toEqual([jp, jp].flatMap((base) => opening.map((file) => base + file)))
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

describe("renew", () => {
  const base = "https://stale.example/raw-bundles/jp/android/"
  const opens = (requested: string[]) => requested.filter((url) => url.endsWith("current.json")).length

  it("gets past a current.json that names a catalog the mirror no longer has", async () => {
    const mirror: Mirror = { version: "1", missing: ["catalogs/1.msgpack"] }
    const cacheModes: (RequestCache | undefined)[] = []
    serve({ [base]: mirror }, cacheModes)
    const lease = acquire(base)
    const read = () => lease.read(({ content }) => readAll(content))
    await expect(read()).rejects.toThrow("catalogs/1.msgpack: HTTP 404")
    mirror.version = "2"
    await expect(read()).rejects.toThrow("catalogs/1.msgpack: HTTP 404")
    lease.renew()
    await read()
    // Asked past the browser's own copy, which may still be the old one.
    expect(cacheModes).toEqual([undefined, "no-cache"])
  })

  it("renews once for all users that failed on the same content", async () => {
    const requested = serve({ [base]: { version: "1" } })
    const users = [acquire(base), acquire(base), acquire(base)] as const
    await Promise.all(users.map((user) => user.open()))
    users[0].renew()
    const { content } = await users[0].open()
    expect(users.map((user) => user.outdated)).toEqual([false, true, true])
    users[1].renew()
    users[2].renew()
    expect((await users[1].open()).content).toBe(content)
    expect(users.map((user) => user.outdated)).toEqual([false, false, true])
    expect(opens(requested)).toBe(2)
    // One that never opened it has nothing to renew.
    acquire(base).renew()
    expect((await users[2].open()).content).toBe(content)
  })

  it("leaves a content alone that another user loads or shows a model from", async () => {
    serve({ [base]: { version: "1" } })
    const [stage, list] = [acquire(base), acquire(base)]
    const { content } = await stage.open()
    await list.open()
    stage.active = true
    list.renew()
    expect((await list.open()).content).toBe(content)
    // Its own failure renews it, and so does the list's once the stage shows nothing.
    stage.renew()
    const second = (await list.open()).content
    expect(second).not.toBe(content)
    stage.active = false
    list.renew()
    expect((await stage.open()).content).not.toBe(second)
  })

  it("hands out no content that was renewed while it opened", async () => {
    const requested = serve({ [base]: { version: "1" } })
    const [first, second] = [acquire(base), acquire(base)]
    const opening = first.open()
    void second.open()
    second.renew()
    expect((await opening).content).toBe((await second.open()).content)
    expect(first.outdated).toBe(false)
    expect(opens(requested)).toBe(2)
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
    // The catalog came with the opening; asked for again it is read again.
    await readAll(content)
    await readAll(content)
    const [catalog, master, model] = paths("1")
    expect(requested).toEqual([china + master, ...[master, model, catalog, master, model].map((path) => global + path)])
  })

  it("ends in a clear error when both hosts lack the mirror", async () => {
    serve({})
    await expect(acquire(china).open()).rejects.toThrow(`${global}current.json: HTTP 404`)
  })
})

describe("a configured root on the China host", () => {
  const configured = "https://sekai-assets-cn03-she01-cdn.haruki.seiunx.com/raw-bundles"

  it("stands alone: its files and the backdrop are never asked from global", async () => {
    process.env[ROOT] = configured
    const requested = serve({ [china]: { version: "1", missing: ["bundles/"] }, [global]: { version: "2" } })
    const { content } = await acquire(resolveCostumeContentBaseUrl("global", "tw")).open()
    await expect(readAll(content)).rejects.toThrow("HTTP 404")
    expect(requested).toEqual(["current.json", ...paths("1")].map((path) => china + path))

    markAssetHostDown(china)
    const kernel = { setBackground: async () => { throw new Error("image") } } as unknown as Haruki3DKernel
    await expect(showArchiveBackdrop(kernel, content, china, () => true)).rejects.toThrow("image")
    expect(content.archiveBackgroundBaseUrl).toBe(china)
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
    await showArchiveBackdrop(kernel, content, china, () => true)
    expect(asked).toEqual([china, global])
  })

  it("rejects when no route has it", async () => {
    const content = {} as HarukiCostumeShopContent
    const { asked, kernel } = kernelFailing([china, global], content)
    await expect(showArchiveBackdrop(kernel, content, china, () => true)).rejects.toThrow("image")
    expect(asked).toEqual([china, global])
  })

  it("does not bring the backdrop back once the frame was switched to plain", async () => {
    const content = {} as HarukiCostumeShopContent
    const { asked, kernel } = kernelFailing([china], content)
    await showArchiveBackdrop(kernel, content, china, () => false)
    expect(asked).toEqual([china])
  })
})

describe("the characters' rows in columns", () => {
  const current = { compactMaster: "master/compact/", dataVersion: "7", assetVersion: "6" }
  const table = { __ENUM__: {}, __DELTA__: { id: true }, id: [5, 1] }
  const file = {
    gameCharacters: table, gameCharacterUnits: table, gameCharacterUnit3dMotions: table, character3ds: table, costume3ds: table,
    costume3dModels: table, costume3dModelNotAvailablePatterns: [], costume3dModelDefaultHairs: [], costume3dSources: [],
  }

  let mirrors = 0

  /** Character 3's rows from a mirror of its own, and the files asked for after the opening ones. */
  async function read(mirror: Mirror) {
    const root = `https://compact-${++mirrors}.example/raw-bundles/jp/android/`
    const requested = serve({ [root]: { version: "1", ...mirror } })
    const { content } = await acquire(root).open()
    const rows: unknown = await content.provideMasterData(3)
    return { rows, requested: requested.slice(opening.length).map((url) => url.replace(root, "")) }
  }

  it("come from the directory current.json names, with its version", async () => {
    const { rows, requested } = await read({ current, files: { "master/compact/3.json": file } })
    expect(requested).toEqual(["master/compact/3.json"])
    expect(rows).toMatchObject({ version: "7", costume3ds: [{ id: 5 }, { id: 6 }], costume3dModelDefaultHairs: [], costume3dSources: [] })
  })

  it("give way to the plain file when they are missing or malformed", async () => {
    const both = ["master/compact/3.json", "master/characters/3.json"]
    const plain = { served: "master/characters/3.json" }
    expect(await read({ current, missing: ["master/compact/"] })).toEqual({ rows: plain, requested: both })
    for (const broken of [[], { ...file, costume3ds: undefined }, { ...file, costume3ds: [{ id: 1 }] }, { ...file, costume3dSources: {} }]) {
      expect(await read({ current, files: { "master/compact/3.json": broken } })).toEqual({ rows: plain, requested: both })
    }
  })

  it("are not asked for where current.json names no directory of the mirror", async () => {
    for (const compactMaster of [undefined, "", 1, "master/compact", "/master/compact/", "../compact/", "https://elsewhere.example/"]) {
      expect((await read({ current: { ...current, compactMaster } })).requested).toEqual(["master/characters/3.json"])
    }
  })
})

it("asks for a bundle's smaller copy by its catalog row where current.json names their directory", async () => {
  const row = { bundleName: "shader/live", hash: "h", crc: -1, fileSize: 2 } as HarukiOriginalAssetBundleElement
  for (const [packedBundles, copies] of [["packed/", ["packed/shader/live-4294967295-2.bundle.br"]], [undefined, []], ["https://elsewhere.example/", []]] as const) {
    const base = `https://packed-${copies.length}-${typeof packedBundles}.example/raw-bundles/jp/android/`
    const requested = serve({ [base]: { version: "1", current: { packedBundles, packedFiles: "files/" } } })
    // The engine is not told of the copies: it would read them past the loading bar and the second route.
    const { content } = await acquire(base).open()
    // What the test mirror serves is no bundle, so the plain one follows.
    await content.provideBundle(row, context())
    expect(requested.slice(opening.length).map((url) => url.replace(base, ""))).toEqual([...copies, "bundles/shader/live.bundle?h=h"])
  }
})

it("says that the browser is too old where the engine cannot start, and leaves other errors alone", () => {
  const refused = new RangeError("WebAssembly.Module is disallowed on the main thread, if the buffer size is larger than 4KB.")
  const explained = explainEngineError(refused)
  expect(explained).toBeInstanceOf(TranslatedError)
  expect((explained as TranslatedError).cause).toBe(refused)
  for (const other of [new RangeError("could not allocate memory"), new TypeError("Failed to fetch")]) {
    expect(explainEngineError(other)).toBe(other)
  }
})
