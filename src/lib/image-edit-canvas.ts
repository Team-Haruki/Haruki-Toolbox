/**
 * Runs image edits without leaving full-size canvases to the garbage
 * collector: a drag replays its operations every frame, and a phone allows
 * only so much canvas memory.
 */

import { applyImageEditOp, createEditCanvas, type CanvasFactory, type EditCanvas, type ImageEditOp, type ImageSource } from "image-edit-kit"

/** Gives a canvas' pixels back now; it cannot be drawn afterwards. */
export function freeEditCanvas(canvas: EditCanvas) {
  canvas.width = 0
  canvas.height = 0
}

/**
 * `ops` applied to `source` one after another, on a new canvas (null without
 * operations). Every canvas on the way is freed once the next one has read
 * it; `source` is left alone.
 */
export function applyImageEditOps(
  source: ImageSource,
  ops: readonly ImageEditOp[],
  createCanvas: CanvasFactory = createEditCanvas,
): EditCanvas | null {
  let current: EditCanvas | null = null
  for (const op of ops) {
    const scratch: EditCanvas[] = current ? [current] : []
    let next: EditCanvas | null = null
    try {
      next = applyImageEditOp(current ?? source, op, {
        createCanvas: (width, height) => {
          const canvas = createCanvas(width, height)
          scratch.push(canvas)
          return canvas
        },
      })
    } finally {
      for (const canvas of scratch) if (canvas !== next) freeEditCanvas(canvas)
    }
    current = next
  }
  return current
}
