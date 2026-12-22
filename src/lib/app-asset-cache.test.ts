import { describe, expect, test } from "bun:test"
import { APP_ASSET_CACHE, deleteBadAssetEntries, isAssetResponse, isHashedAssetPath } from "./app-asset-cache"

function answer(contentType: string | null, status = 200) {
  return new Response("x", { status, headers: contentType === null ? {} : { "content-type": contentType } })
}

describe("isHashedAssetPath", () => {
  test("accepts build output and leaves out files with a fixed name", () => {
    expect(isHashedAssetPath("/assets/app-boot-B7V0AlR0.js")).toBe(true)
    expect(isHashedAssetPath("/assets/settings--PNmdJNM.js")).toBe(true)
    expect(isHashedAssetPath("/assets/zh-CN-admin-BHGJN-8n.js")).toBe(true)
    expect(isHashedAssetPath("/assets/haruki.ico")).toBe(false)
    expect(isHashedAssetPath("/assets/attr/attr_icon_mysterious.png")).toBe(false)
    expect(isHashedAssetPath("/rank-border/card/res001_no004_normal.png")).toBe(false)
  })
})

describe("isAssetResponse", () => {
  test("takes a script or a style sheet only with its own type", () => {
    expect(isAssetResponse("/assets/a-12345678.js", answer("text/javascript; charset=utf-8"))).toBe(true)
    expect(isAssetResponse("/assets/a-12345678.js", answer("application/javascript"))).toBe(true)
    expect(isAssetResponse("/assets/a-12345678.js", answer("text/html; charset=utf-8"))).toBe(false)
    expect(isAssetResponse("/assets/a-12345678.js", answer(null))).toBe(false)
    expect(isAssetResponse("/assets/a-12345678.css", answer("text/css"))).toBe(true)
    expect(isAssetResponse("/assets/a-12345678.css", answer("text/html"))).toBe(false)
  })

  test("takes any other file unless a page came back for it", () => {
    expect(isAssetResponse("/assets/a-12345678.wasm", answer("application/wasm"))).toBe(true)
    expect(isAssetResponse("/assets/a-12345678.woff2", answer(null))).toBe(true)
    expect(isAssetResponse("/assets/a-12345678.wasm", answer("text/html"))).toBe(false)
  })

  test("refuses an error status", () => {
    expect(isAssetResponse("/assets/a-12345678.js", answer("text/javascript", 404))).toBe(false)
  })
})

describe("deleteBadAssetEntries", () => {
  test("drops the page stored for a script and keeps the rest", async () => {
    const entries = new Map([
      ["https://x.test/assets/good-12345678.js", answer("text/javascript")],
      ["https://x.test/assets/bad-12345678.js", answer("text/html")],
      ["https://x.test/assets/good-12345678.css", answer("text/css")],
    ])
    const opened: string[] = []
    const storage = {
      open: async (name: string) => {
        opened.push(name)
        return {
          keys: async () => [...entries.keys()].map((url) => new Request(url)),
          match: async (request: Request) => entries.get(request.url),
          delete: async (request: Request) => entries.delete(request.url),
        } as unknown as Cache
      },
    }

    expect(await deleteBadAssetEntries(storage)).toBe(1)
    expect(opened).toEqual([APP_ASSET_CACHE])
    expect([...entries.keys()]).toEqual([
      "https://x.test/assets/good-12345678.js",
      "https://x.test/assets/good-12345678.css",
    ])
  })
})
