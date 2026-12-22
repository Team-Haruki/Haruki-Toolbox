import { describe, expect, test } from "bun:test"
import type { Haruki3DKernel } from "../vendor/haruki-3d-engine/haruki-3d-engine.js"
import { KernelOwner } from "./kernel-owner"

type FakeCanvas = HTMLCanvasElement & { inPage: boolean; contextLost: boolean }

function deferred<T = void>() {
  let resolve!: (value: T) => void
  let reject!: (error: unknown) => void
  const promise = new Promise<T>((onResolve, onReject) => {
    resolve = onResolve
    reject = onReject
  })
  return { promise, resolve, reject }
}

/** An engine whose kernels say what became of them; `destroy()` waits for `downloads`, as the real one does. */
function setup() {
  const downloads = deferred()
  const engine = { loading: [] as ReturnType<typeof deferred<void>>[], hold: false }
  const canvases: FakeCanvas[] = []
  const kernels: { url: string; canvas: HTMLCanvasElement; destroyCalls: number }[] = []
  const owner = new KernelOwner({
    loadEngine: async () => {
      if (engine.hold) {
        const load = deferred()
        engine.loading.push(load)
        await load.promise
      }
      return (canvas, url) => {
        const kernel = { url, canvas, destroyCalls: 0 }
        kernels.push(kernel)
        return Object.assign(kernel, {
          destroy: () => {
            kernel.destroyCalls++
            return downloads.promise
          },
        }) as unknown as Haruki3DKernel
      }
    },
    addCanvas: () => {
      const canvas = {
        inPage: true,
        contextLost: false,
        width: 1400,
        height: 1000,
        remove: () => (canvas.inPage = false),
        getContext: () => ({ getExtension: () => ({ loseContext: () => (canvas.contextLost = true) }) }),
      } as unknown as FakeCanvas
      canvases.push(canvas)
      return canvas
    },
  })
  const settle = () => new Promise((resolve) => setTimeout(resolve, 0))
  return { owner, engine, kernels, canvases, downloads, settle }
}

describe("KernelOwner", () => {
  test("calls for one host share one kernel", async () => {
    const { owner, kernels } = setup()
    const [first, second] = await Promise.all([owner.acquire("jp"), owner.acquire("jp")])
    expect(first).toBe(second)
    expect(await owner.acquire("jp")).toBe(first)
    expect(kernels).toHaveLength(1)
  })

  test("a new host gets its kernel while the last one still waits for its download, and that one is destroyed", async () => {
    const { owner, kernels, canvases, downloads, settle } = setup()
    await owner.acquire("jp")
    // two changes in a row: the first is overtaken before its kernel exists
    const overtaken = owner.acquire("cn")
    const current = await owner.acquire("kr")
    expect(await overtaken).toBeNull()
    expect(owner.kernel).toBe(current)
    expect(kernels.map(({ url, destroyCalls }) => [url, destroyCalls])).toEqual([["jp", 1], ["kr", 0]])
    expect(canvases.map((canvas) => canvas.inPage)).toEqual([false, false, true])

    downloads.resolve()
    await settle()
    expect(canvases[0]).toMatchObject({ contextLost: true, width: 1, height: 1 })
    expect(canvases[2]).toMatchObject({ contextLost: false, width: 1400 })
  })

  test("leaving while the engine loads creates nothing", async () => {
    const { owner, engine, kernels, canvases } = setup()
    engine.hold = true
    const pending = owner.acquire("jp")
    owner.dispose()
    engine.loading[0]!.resolve()
    expect(await pending).toBeNull()
    expect(await owner.acquire("jp")).toBeNull()
    expect(kernels).toHaveLength(0)
    expect(canvases.map((canvas) => canvas.inPage)).toEqual([false])
  })

  test("leaving destroys the kernel once", async () => {
    const { owner, kernels } = setup()
    await owner.acquire("jp")
    owner.dispose()
    owner.dispose()
    expect(kernels[0]!.destroyCalls).toBe(1)
    expect(owner.kernel).toBeNull()
  })

  test("an engine that did not load is asked for again", async () => {
    const { owner, engine, kernels, canvases } = setup()
    engine.hold = true
    const failed = owner.acquire("jp")
    engine.loading[0]!.reject(new Error("offline"))
    await expect(failed).rejects.toThrow("offline")
    expect(canvases[0]!.inPage).toBe(false)
    engine.hold = false
    expect(await owner.acquire("jp")).not.toBeNull()
    expect(kernels).toHaveLength(1)
  })
})
