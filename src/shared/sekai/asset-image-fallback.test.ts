import { afterAll, afterEach, describe, expect, test } from "bun:test"
import {
  ASSET_HOST_DOWN_AGAIN_MS,
  ASSET_HOST_DOWN_MS,
  isAssetHostDown,
  isMissingPicture,
  markAssetHostDown,
  preferAssetHost,
  probeAssetHostFailure,
  resetAssetHostState,
  resolveAssetHostTwinUrl,
  resolveAssetImageFallback,
} from "@/shared/sekai/asset-image-fallback"
import { SEKAI_ASSET_ENDPOINT_ROOTS } from "@/shared/sekai/data-sources"

const CN = SEKAI_ASSET_ENDPOINT_ROOTS.china_cdn
const GLOBAL = SEKAI_ASSET_ENDPOINT_ROOTS.global
const THUMB = `${CN}/jp-assets/startapp/thumbnail/costume/cos0001.png`
const THUMB_GLOBAL = `${GLOBAL}/jp-assets/startapp/thumbnail/costume/cos0001.png`

const realFetch = globalThis.fetch
let questions = 0
function host(reply: () => Response) {
  questions = 0
  globalThis.fetch = (async () => (questions++, reply())) as unknown as typeof fetch
}
const answer = (status: number) => host(() => new Response(null, { status }))
const fail = (error: unknown) => host(() => {
  throw error
})

afterEach(() => resetAssetHostState())
afterAll(() => {
  globalThis.fetch = realFetch
})

describe("resolveAssetHostTwinUrl", () => {
  test("maps the China CDN to the same path on the global host", () => {
    expect(resolveAssetHostTwinUrl(THUMB)).toBe(THUMB_GLOBAL)
  })

  test("has no twin for the global host, other hosts or nothing", () => {
    expect(resolveAssetHostTwinUrl(THUMB_GLOBAL)).toBeNull()
    expect(resolveAssetHostTwinUrl("https://images.haruki.seiunx.com/sekai-toolbox/a.png")).toBeNull()
    expect(resolveAssetHostTwinUrl(`${CN}evil.example/a.png`)).toBeNull()
    expect(resolveAssetHostTwinUrl(null)).toBeNull()
  })
})

describe("probeAssetHostFailure", () => {
  test("a network error, a timeout or a 5xx is the host failing", async () => {
    fail(new TypeError("Failed to fetch"))
    expect(await probeAssetHostFailure(THUMB)).toBe(true)
    fail(new DOMException("timed out", "TimeoutError"))
    expect(await probeAssetHostFailure(THUMB)).toBe(true)
    answer(502)
    expect(await probeAssetHostFailure(THUMB)).toBe(true)
  })

  test("a 2xx means the image broke on a working host (cut short): try the twin", async () => {
    answer(200)
    expect(await probeAssetHostFailure(THUMB)).toBe(true)
  })

  test("a 4xx is the file missing, never a host failure", async () => {
    answer(403)
    expect(await probeAssetHostFailure(THUMB)).toBe(false)
    answer(404)
    expect(await probeAssetHostFailure(THUMB)).toBe(false)
  })
})

describe("isMissingPicture", () => {
  test("only a 404 says there is no such file", async () => {
    for (const status of [200, 403, 502]) {
      answer(status)
      expect(await isMissingPicture(THUMB)).toBe(false)
    }
    fail(new TypeError("Failed to fetch"))
    expect(await isMissingPicture(THUMB)).toBe(false)
    answer(404)
    expect(await isMissingPicture(THUMB)).toBe(true)
  })

  test("asks once for every image of a missing file, also after the check of the host", async () => {
    answer(404)
    expect(await probeAssetHostFailure(THUMB)).toBe(false)
    expect(await Promise.all([isMissingPicture(THUMB), isMissingPicture(THUMB)])).toEqual([true, true])
    expect(questions).toBe(1)
  })

  test("does not ask a host whose answers a page cannot read", async () => {
    answer(404)
    expect(await isMissingPicture("https://images.haruki.seiunx.com/sekai-toolbox/a.png")).toBe(false)
    expect(questions).toBe(0)
  })
})

describe("resolveAssetImageFallback", () => {
  test("gives the twin and marks the host down when it is failing", async () => {
    expect(await resolveAssetImageFallback(THUMB, async () => true)).toBe(THUMB_GLOBAL)
    expect(isAssetHostDown(THUMB)).toBe(true)
  })

  test("gives nothing for a missing file", async () => {
    expect(await resolveAssetImageFallback(THUMB, async () => false)).toBeNull()
    expect(isAssetHostDown(THUMB)).toBe(false)
  })

  test("skips the probe while the host is down", async () => {
    markAssetHostDown(THUMB)
    let probed = false
    expect(await resolveAssetImageFallback(THUMB, async () => (probed = true))).toBe(THUMB_GLOBAL)
    expect(probed).toBe(false)
  })

  test("asks about a missing file once", async () => {
    let probes = 0
    const probe = async () => (probes++, false)
    expect(await resolveAssetImageFallback(THUMB, probe)).toBeNull()
    expect(await resolveAssetImageFallback(THUMB, probe)).toBeNull()
    expect(probes).toBe(1)
  })

  test("a burst of failures on one host shares the first probe", async () => {
    let probes = 0
    let answer!: (failed: boolean) => void
    const probe = () => (probes++, new Promise<boolean>((resolve) => (answer = resolve)))
    const other = `${CN}/jp-assets/startapp/thumbnail/costume/cos0002.png`
    const first = resolveAssetImageFallback(THUMB, probe)
    const second = resolveAssetImageFallback(other, probe)
    answer(true)
    expect(await first).toBe(THUMB_GLOBAL)
    expect(await second).toBe(`${GLOBAL}/jp-assets/startapp/thumbnail/costume/cos0002.png`)
    expect(probes).toBe(1)
  })

  test("has nothing to offer on the global host", async () => {
    expect(await resolveAssetImageFallback(THUMB_GLOBAL, async () => true)).toBeNull()
  })
})

describe("preferAssetHost", () => {
  test("uses the twin while the host is down, then the host again", () => {
    const now = 1_000_000
    expect(preferAssetHost(THUMB, now)).toBe(THUMB)
    markAssetHostDown(THUMB, now)
    expect(preferAssetHost(THUMB, now + 1)).toBe(THUMB_GLOBAL)
    expect(preferAssetHost(THUMB, now + ASSET_HOST_DOWN_MS + 1)).toBe(THUMB)
  })

  test("keeps a host that fails again soon behind its twin for longer", () => {
    const first = 1_000_000
    markAssetHostDown(THUMB, first)
    const second = first + ASSET_HOST_DOWN_MS + 1
    markAssetHostDown(THUMB, second)
    expect(preferAssetHost(THUMB, second + ASSET_HOST_DOWN_MS + 1)).toBe(THUMB_GLOBAL)
    expect(preferAssetHost(THUMB, second + ASSET_HOST_DOWN_AGAIN_MS + 1)).toBe(THUMB)
  })

  test("counts the failures of one burst once", () => {
    const now = 1_000_000
    markAssetHostDown(THUMB, now)
    markAssetHostDown(THUMB, now + 5)
    expect(preferAssetHost(THUMB, now + ASSET_HOST_DOWN_MS + 1)).toBe(THUMB)
  })

  test("starts over after a quiet while", () => {
    const now = 1_000_000
    markAssetHostDown(THUMB, now)
    const later = now + ASSET_HOST_DOWN_AGAIN_MS + 1
    markAssetHostDown(THUMB, later)
    expect(preferAssetHost(THUMB, later + ASSET_HOST_DOWN_MS + 1)).toBe(THUMB)
  })
})
