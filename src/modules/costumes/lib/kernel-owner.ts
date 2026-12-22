import type { Haruki3DKernel } from "../vendor/haruki-3d-engine/haruki-3d-engine-costume-shop.js"
import { acquireCostumeContent, type CostumeContentLease, type OpenedContent } from "./costume-content"

/** A kernel with what is its own: the canvas it draws on and the content it reads. */
export type KernelStage = OpenedContent & {
  readonly kernel: Haruki3DKernel
  readonly canvas: HTMLCanvasElement
}

type KernelSlot = {
  readonly lease: CostumeContentLease
  stage: KernelStage | null
}

export type KernelOwnerOptions = {
  /** A new canvas, in the page. */
  addCanvas: () => HTMLCanvasElement
  /** The kernel exists: size it, give it its background. */
  onCreated: () => void
  acquireContent?: (baseUrl: string) => CostumeContentLease
}

/**
 * Creates and destroys the 3D kernels of one viewer, and holds the content
 * they read: at most one is current, and each that stops being it is
 * destroyed, gives its graphics memory back and then lets go of its content. A
 * kernel has a canvas of its own, so the next one does not wait for the last to
 * give its canvas back (which it does only when the load it is in has ended).
 */
export class KernelOwner {
  private readonly options: KernelOwnerOptions
  private slot: KernelSlot | null = null
  private disposed = false
  /** The renewals asked for so far: content is only opened after them. */
  private renewed: Promise<unknown> = Promise.resolve()

  constructor(options: KernelOwnerOptions) {
    this.options = options
  }

  /** The current kernel with its canvas and content, once it exists. */
  get stage(): KernelStage | null {
    return this.slot?.stage ?? null
  }

  get kernel(): Haruki3DKernel | null {
    return this.stage?.kernel ?? null
  }

  /** The content the current kernel reads, or will read. */
  get lease(): CostumeContentLease | null {
    return this.slot?.lease ?? null
  }

  /** Holds the content of `baseUrl`; the kernel on another one, or on one renewed since, goes. Null once disposed. */
  hold(baseUrl: string): CostumeContentLease | null {
    if (this.disposed) return null
    if (this.slot?.lease.baseUrl === baseUrl && !this.slot.lease.outdated) return this.slot.lease
    // Before the last one lets go: content that both use stays.
    const lease = (this.options.acquireContent ?? acquireCostumeContent)(baseUrl)
    this.release()
    this.slot = { lease, stage: null }
    return lease
  }

  /**
   * The kernel on the content held, created by the first load. `wanted`: whether the load that asks is still the
   * current one. Null when it is not, or when other content is held by then: such a load creates nothing.
   */
  async acquire(wanted: () => boolean): Promise<Haruki3DKernel | null> {
    const slot = this.slot
    if (!slot) return null
    if (!slot.stage) {
      const current = () => this.slot === slot && wanted()
      await this.renewed
      if (!current()) return null
      const opened = await slot.lease.open()
      if (!current()) return null
      if (!slot.stage) {
        slot.stage = this.createStage(opened)
        this.options.onCreated()
      }
    }
    slot.lease.active = true
    return slot.stage.kernel
  }

  /** Destroys the current kernel; the next load makes a new one, with `renew` on the mirror's current version. */
  release({ renew = false } = {}) {
    const slot = this.slot
    this.slot = null
    if (!slot) return
    slot.lease.active = false
    slot.stage?.canvas.remove()
    const closed = this.close(slot, renew)
    if (renew) this.renewed = Promise.all([this.renewed, closed])
  }

  /** The viewer is gone: nothing is created from here on. */
  dispose() {
    this.disposed = true
    this.release()
  }

  private createStage({ engine, content }: OpenedContent): KernelStage {
    const canvas = this.options.addCanvas()
    try {
      return { engine, content, canvas, kernel: engine.createHaruki3DKernel({ canvas, content, background: "transparent" }) }
    } catch (error) {
      canvas.remove()
      throw error
    }
  }

  private async close({ lease, stage }: KernelSlot, renew: boolean) {
    await stage?.kernel.destroy().catch(() => {})
    if (stage) freeCanvas(stage.canvas)
    if (renew) lease.renew()
    lease.release()
  }
}

/** Gives the drawing buffer and the context back now instead of at some garbage collection: browsers allow few. */
function freeCanvas(canvas: HTMLCanvasElement) {
  canvas.getContext("webgl2")?.getExtension("WEBGL_lose_context")?.loseContext()
  canvas.width = 1
  canvas.height = 1
}
