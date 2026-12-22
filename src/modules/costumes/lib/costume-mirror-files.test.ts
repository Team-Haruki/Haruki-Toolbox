import { afterEach, beforeEach, describe, expect, it } from "bun:test"
import { isAssetHostDown, resetAssetHostState } from "@/shared/sekai/asset-image-fallback"
import { fetchMirrorFile, MirrorFileError, readMirrorFile } from "./costume-mirror-files"

const FILE = "/raw-bundles/jp/android/bundles/shader/live.bundle"
const china = `https://sekai-assets-cn03-she01-cdn.haruki.seiunx.com${FILE}`
const global = `https://sekai-assets-haruki.seiunx.net${FILE}`

// import.meta.env is process.env under bun: a developer's own mirror root stays out of the tests.
beforeEach(() => {
  delete process.env.VITE_HARUKI_COSTUME3D_CONTENT_ROOT
})
afterEach(() => resetAssetHostState())

type Answer = () => Response | Error
const ok = (text = "ok"): Answer => () => new Response(text)
const status = (code: number): Answer => () => new Response("", { status: code })
const offline: Answer = () => new TypeError("failed to fetch")
/** A body that breaks off after its first bytes. */
const cut: Answer = () => new Response(new ReadableStream({
  start(controller) {
    controller.enqueue(new Uint8Array([1, 2]))
  },
  pull(controller) {
    controller.error(new TypeError("network error"))
  },
}))

function hosts(answers: Record<string, Answer>) {
  const asked: string[] = []
  const fetchFile = async (url: string) => {
    asked.push(url)
    const answer = answers[url]?.() ?? new Response("", { status: 404 })
    if (answer instanceof Error) {
      throw answer
    }
    return answer
  }
  return { asked, fetchFile }
}

const text = (bytes: ArrayBuffer) => new TextDecoder().decode(bytes)

describe("fetchMirrorFile", () => {
  it.each([
    ["a server error", status(502)],
    ["a network error", offline],
    ["a body cut short", cut],
  ])("reads the file from global after %s, and asks global first from then on", async (_, answer) => {
    const { asked, fetchFile } = hosts({ [china]: answer, [global]: ok() })
    expect(text(await fetchMirrorFile(china, undefined, fetchFile))).toBe("ok")
    expect(asked).toEqual([china, global])
    expect(isAssetHostDown(china)).toBe(true)
    asked.length = 0
    await fetchMirrorFile(china, undefined, fetchFile)
    expect(asked).toEqual([global])
  })

  it("reads a file the China mirror does not have yet from global without counting the host as down", async () => {
    const { asked, fetchFile } = hosts({ [global]: ok() })
    expect(text(await fetchMirrorFile(china, undefined, fetchFile))).toBe("ok")
    expect(asked).toEqual([china, global])
    expect(isAssetHostDown(china)).toBe(false)
  })

  it("reports a file missing on both as missing", async () => {
    const { asked, fetchFile } = hosts({})
    const error = await fetchMirrorFile(china, undefined, fetchFile).catch((reason: unknown) => reason)
    expect(error).toBeInstanceOf(MirrorFileError)
    expect((error as MirrorFileError).message).toBe(`${global}: HTTP 404`)
    expect(asked).toEqual([china, global])
  })

  it("goes back to a China host marked down when global fails too", async () => {
    await fetchMirrorFile(china, undefined, hosts({ [china]: offline, [global]: ok() }).fetchFile)
    const recovered = hosts({ [china]: ok("china"), [global]: offline })
    expect(text(await fetchMirrorFile(china, undefined, recovered.fetchFile))).toBe("china")
    expect(recovered.asked).toEqual([global, china])
  })

  it("never asks the China mirror for global's content, nor another host for a configured root", async () => {
    const down = hosts({ [global]: status(503) })
    await expect(fetchMirrorFile(global, undefined, down.fetchFile)).rejects.toThrow("HTTP 503")
    expect(down.asked).toEqual([global])
    const local = "http://localhost:4200/raw-bundles/jp/android/a.bundle"
    const missing = hosts({})
    await expect(fetchMirrorFile(local, undefined, missing.fetchFile)).rejects.toThrow("HTTP 404")
    expect(missing.asked).toEqual([local])
  })

  it("stops at an abort without blaming the host", async () => {
    const controller = new AbortController()
    const { asked, fetchFile } = hosts({ [china]: () => {
      controller.abort()
      return new DOMException("aborted", "AbortError")
    } })
    await expect(fetchMirrorFile(china, controller.signal, fetchFile)).rejects.toThrow("aborted")
    expect(asked).toEqual([china])
    expect(isAssetHostDown(china)).toBe(false)
  })
})

describe("readMirrorFile", () => {
  it("gives up on a download that stops receiving data", async () => {
    const stalled = (_: string, init?: RequestInit) => Promise.resolve(new Response(new ReadableStream({
      start(controller) {
        controller.enqueue(new Uint8Array([1]))
        init?.signal?.addEventListener("abort", () => controller.error(new DOMException("aborted", "AbortError")))
      },
    })))
    await expect(readMirrorFile(global, undefined, stalled, 5)).rejects.toThrow("timed out")
  })
})
