import { describe, expect, test } from "bun:test"
import type { EditCanvas, ImageEditOp, ImageSource } from "image-edit-kit"
import { applyImageEditOps } from "./image-edit-canvas"

/** Canvases that refuse to be read once they are freed, as a real one of 0×0 does. */
function setup() {
  const made: EditCanvas[] = []
  let failAt = Infinity
  const context = {
    drawImage: (picture: { width: number }) => {
      if (picture.width === 0) throw new Error("InvalidStateError: a freed canvas was drawn")
    },
    getImageData: () => {
      if (made.length >= failAt) throw new Error("out of memory")
      return { data: new Uint8ClampedArray(4), width: 1, height: 1 }
    },
    putImageData: () => {}, translate: () => {}, scale: () => {}, rotate: () => {},
  }
  const createCanvas = (width: number, height: number) => {
    const canvas = { width, height, getContext: () => context } as unknown as EditCanvas
    made.push(canvas)
    return canvas
  }
  const source = { width: 4000, height: 3000 } as ImageSource
  return {
    made, source,
    run: (ops: ImageEditOp[]) => applyImageEditOps(source, ops, createCanvas),
    failAt: (count: number) => (failAt = count),
    held: () => made.filter((canvas) => canvas.width > 0),
  }
}

describe("applyImageEditOps", () => {
  test("only the result keeps its pixels", () => {
    const { run, made, held, source } = setup()
    const result = run([
      { kind: "rotate", turns: 1 },
      // shrinking goes down in halves, each on a canvas of its own
      { kind: "resize", width: 300, height: 400 },
      { kind: "flip", axis: "horizontal" },
    ])!
    expect(made.length).toBeGreaterThan(4)
    expect(held()).toEqual([result])
    expect(result).toMatchObject({ width: 300, height: 400 })
    expect(source.width).toBe(4000)
  })

  test("no operations, no canvas", () => {
    const { run, made } = setup()
    expect(run([])).toBeNull()
    expect(made).toHaveLength(0)
  })

  test("an operation that fails leaves nothing behind", () => {
    const { run, failAt, held } = setup()
    failAt(2)
    expect(() => run([{ kind: "flip", axis: "vertical" }, { kind: "adjust", brightness: 20 }])).toThrow("out of memory")
    expect(held()).toEqual([])
  })
})
