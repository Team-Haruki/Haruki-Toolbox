import { afterEach, beforeEach, describe, expect, test } from "bun:test"
import type { Haruki3DKernel, Haruki3DKernelOptions } from "../vendor/haruki-3d-engine/haruki-3d-engine-costume-shop.js"
import { acquireCostumeContent, type CostumeContentLease } from "./costume-content"
import { KernelOwner } from "./kernel-owner"

type FakeCanvas = HTMLCanvasElement & { inPage: boolean; contextLost: boolean }

const ROOT = "VITE_HARUKI_COSTUME3D_CONTENT_ROOT"
const JP = "https://owner.example/raw-bundles/jp/android/"
const CN = "https://owner.example/raw-bundles/cn/android/"
const KR = "https://owner.example/raw-bundles/kr/android/"
const always = () => true
const settle = () => new Promise((resolve) => setTimeout(resolve, 5))
const realFetch = globalThis.fetch

let dispose: (() => void)[] = []
/** The `current.json` of the mirrors opened, and whether they answer. */
let mirror: { opened: string[]; up: boolean }

beforeEach(() => {
  delete process.env[ROOT]
  mirror = { opened: [], up: true }
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    if (String(input).endsWith("current.json")) {
      mirror.opened.push(String(input))
    }
    return mirror.up ? Response.json({ catalog: "catalogs/1.msgpack" }) : new Response("", { status: 503 })
  }) as typeof fetch
})

afterEach(async () => {
  dispose.forEach((run) => run())
  dispose = []
  await settle()
  globalThis.fetch = realFetch
})

/** The real content leases with an engine whose kernels say what became of them; `destroy()` waits for `load`. */
function setup() {
  const load = Promise.withResolvers<void>()
  const canvases: FakeCanvas[] = []
  const kernels: { content: unknown; canvas: HTMLCanvasElement; destroyCalls: number }[] = []
  /** What happened to a region's kernel and content, in order. */
  const events: string[] = []
  const engine = { broken: false }

  function createHaruki3DKernel({ canvas, content }: Haruki3DKernelOptions) {
    if (engine.broken) {
      throw new Error("no WebGL")
    }
    const kernel = { content, canvas, destroyCalls: 0 }
    kernels.push(kernel)
    return Object.assign(kernel, {
      destroy: async () => {
        kernel.destroyCalls++
        await load.promise
        events.push("destroyed")
      },
    }) as unknown as Haruki3DKernel
  }

  function acquireContent(baseUrl: string): CostumeContentLease {
    const lease = acquireCostumeContent(baseUrl, 0)
    const { open, renew, release } = lease
    return Object.assign(lease, {
      open: async () => {
        const opened = await open()
        return { ...opened, engine: { ...opened.engine, createHaruki3DKernel } }
      },
      renew: () => {
        events.push("renewed")
        renew()
      },
      release: () => {
        events.push("released")
        release()
      },
    })
  }

  let created = 0
  const owner = new KernelOwner({
    acquireContent,
    onCreated: () => {
      expect(owner.kernel).not.toBeNull()
      created += 1
    },
    addCanvas: () => {
      const canvas = {
        inPage: true,
        contextLost: false,
        width: 1400,
        height: 1000,
        remove: () => (canvas.inPage = false),
        getContext: () => ({ getExtension: () => ({ loseContext: () => {
          canvas.contextLost = true
          events.push("freed")
        } }) }),
      } as unknown as FakeCanvas
      canvases.push(canvas)
      return canvas
    },
  })
  dispose.push(() => {
    load.resolve()
    owner.dispose()
  })
  /** A load of `baseUrl`, as the viewer starts one. */
  const kernelFor = (baseUrl: string, wanted = always) => {
    owner.hold(baseUrl)
    return owner.acquire(wanted)
  }
  return { owner, engine, kernels, canvases, events, load, kernelFor, createdCount: () => created }
}

describe("KernelOwner", () => {
  test("loads of one content share one kernel", async () => {
    const { owner, kernels, canvases, kernelFor, createdCount } = setup()
    const [first, second] = await Promise.all([kernelFor(JP), kernelFor(JP)])
    expect(first).not.toBeNull()
    expect(first).toBe(second)
    expect(await kernelFor(JP)).toBe(first)
    expect([kernels.length, canvases.length, createdCount()]).toEqual([1, 1, 1])
    expect(owner.stage).toMatchObject({ kernel: first!, canvas: canvases[0]!, content: kernels[0]!.content })
    expect(owner.lease).toMatchObject({ baseUrl: JP, active: true })
  })

  test("a new region gets its kernel while the last one is still in its load, and that one lets go of its content last", async () => {
    const { owner, kernels, canvases, events, load, kernelFor } = setup()
    await kernelFor(JP)
    const last = owner.lease!
    // two changes in a row: the first is overtaken before its kernel exists
    const overtaken = kernelFor(CN)
    const current = await kernelFor(KR)
    expect(await overtaken).toBeNull()
    expect(owner.kernel).toBe(current)
    expect(kernels.map(({ destroyCalls }) => destroyCalls)).toEqual([1, 0])
    expect(canvases.map((canvas) => canvas.inPage)).toEqual([false, true])
    expect(last.active).toBe(false)
    // only the overtaken one, which had no kernel
    expect(events).toEqual(["released"])
    expect(canvases[0]).toMatchObject({ contextLost: false })

    load.resolve()
    await settle()
    expect(events).toEqual(["released", "destroyed", "freed", "released"])
    expect(canvases[0]).toMatchObject({ contextLost: true, width: 1, height: 1 })
    expect(canvases[1]).toMatchObject({ contextLost: false, width: 1400 })
  })

  test("starting over with a renewal waits for the last kernel, then reads the mirror anew", async () => {
    const { owner, kernels, events, load, kernelFor } = setup()
    await kernelFor(JP)
    owner.release({ renew: true })
    const next = kernelFor(JP)
    await settle()
    expect(kernels).toHaveLength(1)
    expect(owner.kernel).toBeNull()

    load.resolve()
    expect(await next).not.toBeNull()
    expect(events).toEqual(["destroyed", "freed", "renewed", "released"])
    expect(kernels[1]!.content).not.toBe(kernels[0]!.content)
    expect(mirror.opened).toHaveLength(2)
  })

  test("starting over without one keeps the content and does not wait", async () => {
    const { owner, kernels, canvases, kernelFor } = setup()
    await kernelFor(JP)
    owner.release()
    expect(await kernelFor(JP)).not.toBeNull()
    expect(kernels[1]!.content).toBe(kernels[0]!.content)
    expect(canvases[1]).not.toBe(canvases[0]!)
    expect(mirror.opened).toHaveLength(1)
  })

  test("content somebody else renewed gets a new kernel with the next load", async () => {
    const { owner, kernels, kernelFor } = setup()
    const list = acquireCostumeContent(JP, 0)
    dispose.push(() => list.release())
    await list.open()
    const first = await kernelFor(JP)
    list.renew()
    expect(await kernelFor(JP)).toBe(first)

    // once the viewer shows nothing, the list may
    owner.lease!.active = false
    list.renew()
    expect(await kernelFor(JP)).not.toBe(first)
    expect(kernels.map(({ destroyCalls }) => destroyCalls)).toEqual([1, 0])
    expect(kernels[1]!.content).toBe((await list.open()).content)
  })

  test("a load that is not wanted any more creates nothing", async () => {
    const { owner, kernels, canvases, kernelFor } = setup()
    let wanted = true
    const stale = kernelFor(JP, () => wanted)
    wanted = false
    expect(await stale).toBeNull()
    expect([kernels.length, canvases.length]).toEqual([0, 0])
    expect(owner.lease).toMatchObject({ baseUrl: JP, active: false })
    expect(await kernelFor(JP)).not.toBeNull()
  })

  test("leaving while the content opens creates nothing", async () => {
    const { owner, kernels, canvases, events, kernelFor } = setup()
    const pending = kernelFor(JP)
    owner.dispose()
    expect(await pending).toBeNull()
    expect(owner.hold(JP)).toBeNull()
    expect(await owner.acquire(always)).toBeNull()
    expect([kernels.length, canvases.length]).toEqual([0, 0])
    expect(events).toEqual(["released"])
  })

  test("leaving destroys the kernel once", async () => {
    const { owner, kernels, kernelFor } = setup()
    await kernelFor(JP)
    owner.dispose()
    owner.dispose()
    expect(kernels[0]!.destroyCalls).toBe(1)
    expect(owner.kernel).toBeNull()
  })

  test("content that did not open is asked for again", async () => {
    const { canvases, kernelFor } = setup()
    mirror.up = false
    await expect(kernelFor(JP)).rejects.toThrow("HTTP 503")
    expect(canvases).toHaveLength(0)
    mirror.up = true
    expect(await kernelFor(JP)).not.toBeNull()
  })

  test("a kernel that cannot be made leaves no canvas behind", async () => {
    const { owner, engine, canvases, kernelFor, createdCount } = setup()
    engine.broken = true
    await expect(kernelFor(JP)).rejects.toThrow("no WebGL")
    expect(canvases[0]!.inPage).toBe(false)
    expect(owner.stage).toBeNull()
    engine.broken = false
    expect(await kernelFor(JP)).not.toBeNull()
    expect(createdCount()).toBe(1)
  })
})
