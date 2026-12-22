import "@/core/session/session-test-storage"
import { afterEach, beforeEach, expect, jest, spyOn, test } from "bun:test"
import { brotliCompressSync } from "node:zlib"
import { effectScope, ref, type EffectScope } from "vue"
import type { SekaiRegion } from "@/types"
import type { SekaiAssetEndpointPreference } from "@/shared/sekai/types"
import { useCostumeRoleData } from "./useCostumeRoleData"

const realFetch = globalThis.fetch
/** An empty MessagePack map, as both documents of a role without parts. */
const DOCUMENT = new Uint8Array(brotliCompressSync(new Uint8Array([0x80])))

type Download = { host: string; body: ReadableStreamDefaultController<Uint8Array> }

let downloads: Download[]
let scope: EffectScope
let roles = 0

async function settle() {
  for (let turn = 0; turn < 50; turn += 1) {
    await Promise.resolve()
  }
}

/** Every download that is under way moves on by one byte. */
async function arrive(index: number) {
  for (const { body } of downloads) {
    body.enqueue(DOCUMENT.slice(index, index + 1))
  }
  await settle()
}

function openRole() {
  roles += 1
  return scope.run(() => useCostumeRoleData(
    ref<SekaiRegion>("jp"),
    ref<SekaiAssetEndpointPreference>("china_cdn"),
    ref(roles),
    ref("idol"),
  ))!
}

beforeEach(() => {
  jest.useFakeTimers()
  downloads = []
  scope = effectScope()
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input)
    if (!url.includes("/by-role/")) {
      return realFetch(input, init)
    }
    return new Response(new ReadableStream<Uint8Array>({
      start(body) {
        downloads.push({ host: new URL(url).host, body })
        init?.signal?.addEventListener("abort", () => body.error(init.signal?.reason))
      },
    }))
  }) as typeof fetch
})

afterEach(() => {
  scope.stop()
  jest.useRealTimers()
  globalThis.fetch = realFetch
})

test("a slow line may take its time", async () => {
  const { data, error, loading } = openRole()
  await settle()
  for (let index = 0; index < DOCUMENT.length; index += 1) {
    jest.advanceTimersByTime(15_000)
    await arrive(index)
  }
  jest.useRealTimers()
  for (const { body } of downloads) {
    body.close()
  }
  while (loading.value) {
    await new Promise((resolve) => setTimeout(resolve, 5))
  }

  expect(error.value).toBeNull()
  expect(data.value?.options.body).toEqual([])
  expect(downloads).toHaveLength(2)
})

test("a download that stops makes way for the other host", async () => {
  const warn = spyOn(console, "warn").mockImplementation(() => {})
  openRole()
  await settle()
  await arrive(0)
  jest.advanceTimersByTime(20_000)
  await settle()
  warn.mockRestore()

  expect(downloads).toHaveLength(4)
  expect(downloads[2]?.host).not.toBe(downloads[0]?.host)
})
