import { afterEach, beforeEach, describe, expect, it } from "bun:test"
import { existsSync } from "node:fs"
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import path from "node:path"
import { CUBISM_CORE } from "../src/modules/story/engine/cubism-core"
import { CUBISM_CORE_SOURCES, loadCubismCore } from "./cubism-core-plugin"

const otherFile = new TextEncoder().encode("alert(1)")
let dir: string
let cacheFile: string

beforeEach(async () => {
  dir = await mkdtemp(path.join(tmpdir(), "cubism-core-"))
  cacheFile = path.join(dir, "cache/core.js")
})
afterEach(() => rm(dir, { recursive: true, force: true }))

describe("the Cubism Core of a build", () => {
  it("is refused from every source that has another file, and the build fails", async () => {
    const asked: string[] = []
    const loading = loadCubismCore(cacheFile, async (url) => {
      asked.push(url)
      return otherFile
    })
    expect(loading).rejects.toThrow(/another file than the pinned one/)
    await loading.catch(() => {})
    expect(asked).toEqual(CUBISM_CORE_SOURCES)
    expect(existsSync(cacheFile)).toBe(false)
  })

  it("is not taken from a cache that holds another file", async () => {
    cacheFile = path.join(dir, "core.js")
    await writeFile(cacheFile, otherFile)
    await expect(loadCubismCore(cacheFile, async () => {
      throw new Error("offline")
    })).rejects.toThrow(/offline/)
    expect(await readFile(cacheFile)).toEqual(Buffer.from(otherFile))
  })

  it("comes from the next source when one fails, and from the cache afterwards", async () => {
    const sha256 = new Bun.CryptoHasher("sha256").update(otherFile).digest("hex")
    let calls = 0
    const file = await loadCubismCore(cacheFile, async () => {
      if (++calls === 1) throw new Error("HTTP 503")
      return otherFile
    }, sha256)
    expect(file).toEqual(otherFile)
    expect(calls).toBe(2)
    expect(await loadCubismCore(cacheFile, async () => {
      throw new Error("asked again")
    }, sha256)).toEqual(Buffer.from(otherFile))
  })

  it("is named after its content", () => {
    expect(CUBISM_CORE.fileName).toContain(CUBISM_CORE.sha256.slice(0, 8))
  })
})
