import type { Haruki3DKernel } from "../vendor/haruki-3d-engine/haruki-3d-engine.js"

type KernelSlot = {
  assetBaseUrl: string
  canvas: HTMLCanvasElement
  kernel: Haruki3DKernel | null
  ready: Promise<Haruki3DKernel | null>
}

export type KernelOwnerOptions = {
  /** Loads the engine and resolves to its constructor. */
  loadEngine: () => Promise<(canvas: HTMLCanvasElement, assetBaseUrl: string) => Haruki3DKernel>
  /** A new canvas, in the page. */
  addCanvas: () => HTMLCanvasElement
}

/**
 * Creates and destroys the 3D kernels of one viewer: at most one is current,
 * and each that stops being it is destroyed. A kernel has a canvas of its own,
 * so the next one does not wait for the last to give its canvas back (which it
 * does only when the download it is in has ended).
 */
export class KernelOwner {
  private readonly options: KernelOwnerOptions
  private slot: KernelSlot | null = null
  private disposed = false

  constructor(options: KernelOwnerOptions) {
    this.options = options
  }

  /** The current kernel, once it exists. */
  get kernel(): Haruki3DKernel | null {
    return this.slot?.kernel ?? null
  }

  /** The kernel for `assetBaseUrl`; null when another one was asked for, or the viewer left, meanwhile. */
  acquire(assetBaseUrl: string): Promise<Haruki3DKernel | null> {
    if (this.disposed) return Promise.resolve(null)
    if (this.slot?.assetBaseUrl === assetBaseUrl) return this.slot.ready
    this.release()
    const slot: KernelSlot = {
      assetBaseUrl,
      canvas: this.options.addCanvas(),
      kernel: null,
      ready: Promise.resolve(null),
    }
    this.slot = slot
    slot.ready = this.create(slot)
    return slot.ready
  }

  /** Destroys the current kernel; the next `acquire` makes a new one. */
  release() {
    const slot = this.slot
    this.slot = null
    if (!slot) return
    slot.canvas.remove()
    if (slot.kernel) void slot.kernel.destroy().catch(() => {}).then(() => freeCanvas(slot.canvas))
  }

  /** The viewer is gone: nothing is created from here on. */
  dispose() {
    this.disposed = true
    this.release()
  }

  private async create(slot: KernelSlot): Promise<Haruki3DKernel | null> {
    try {
      const createKernel = await this.options.loadEngine()
      if (this.slot !== slot) return null
      slot.kernel = createKernel(slot.canvas, slot.assetBaseUrl)
      return slot.kernel
    } catch (error) {
      if (this.slot === slot) this.release()
      throw error
    }
  }
}

/** Gives the drawing buffer and the context back now instead of at some garbage collection: browsers allow few. */
function freeCanvas(canvas: HTMLCanvasElement) {
  canvas.getContext("webgl2")?.getExtension("WEBGL_lose_context")?.loseContext()
  canvas.width = 1
  canvas.height = 1
}
