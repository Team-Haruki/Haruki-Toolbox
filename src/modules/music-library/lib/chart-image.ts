import { encodeImageCanvas } from "image-edit-kit"

/** The most pixels a canvas may have on an iPhone; a larger one stays empty without an error. */
const MAX_CANVAS_PIXELS = 4096 * 4096

/**
 * The static chart as a PNG in its own size, or as large as a canvas may be.
 * The SVG has to hold its pictures itself: a browser loads nothing for an SVG
 * that it draws as an image.
 */
export async function renderChartPng(svg: SVGSVGElement): Promise<Blob> {
  const width = Number(svg.getAttribute("width"))
  const height = Number(svg.getAttribute("height"))
  const scale = Math.min(1, Math.sqrt(MAX_CANVAS_PIXELS / (width * height)))
  const copy = svg.cloneNode(true) as SVGSVGElement
  // The zoom on the page.
  copy.removeAttribute("style")

  const canvas = document.createElement("canvas")
  canvas.width = Math.floor(width * scale)
  canvas.height = Math.floor(height * scale)
  const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(copy)], { type: "image/svg+xml" }))
  try {
    const image = new Image()
    await new Promise((resolve, reject) => {
      image.onload = resolve
      image.onerror = () => reject(new Error("the chart could not be drawn"))
      image.src = url
    })
    const context = canvas.getContext("2d")
    if (!context) {
      throw new Error("the chart could not be drawn")
    }
    // The note pictures are shrunk a lot; Safari leaves them jagged otherwise.
    context.imageSmoothingQuality = "high"
    context.drawImage(image, 0, 0, canvas.width, canvas.height)
    return await encodeImageCanvas(canvas)
  } finally {
    URL.revokeObjectURL(url)
    // Safari keeps the memory of a canvas until much later.
    canvas.width = 0
    canvas.height = 0
  }
}
