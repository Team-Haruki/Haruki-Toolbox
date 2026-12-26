const SVG_NAMESPACE = "http://www.w3.org/2000/svg"

/** What a drawing consists of: no script, no link, no HTML and nothing that changes by itself. */
const DRAWING_ELEMENTS: ReadonlySet<string> = new Set([
  "circle", "clipPath", "defs", "desc", "ellipse", "g", "image", "line", "linearGradient", "marker", "mask", "path",
  "pattern", "polygon", "polyline", "radialGradient", "rect", "stop", "style", "svg", "symbol", "text", "title", "tspan",
  "use",
])

/** A part of the same drawing, or a picture that the drawing holds itself. */
const OWN_REFERENCE = /^(?:#|data:image\/)/

function isDrawingAttribute({ localName, value }: Attr): boolean {
  return !localName.startsWith("on") && (localName !== "href" || OWN_REFERENCE.test(value))
}

/**
 * The chart engine's SVG as elements to put into the page. The names in it
 * come from data files; the engine escapes them, and should it miss one, what
 * is not part of a drawing is left out here. A parsed document runs nothing.
 */
export function parseChartSvg(markup: string): SVGSVGElement | null {
  const chart = new DOMParser().parseFromString(markup, "text/html").querySelector("svg")
  if (!chart) {
    return null
  }
  for (const element of [chart, ...chart.querySelectorAll("*")]) {
    if (element.namespaceURI !== SVG_NAMESPACE || !DRAWING_ELEMENTS.has(element.localName)) {
      element.remove()
      continue
    }
    for (const attribute of [...element.attributes].filter((item) => !isDrawingAttribute(item))) {
      element.removeAttributeNode(attribute)
    }
  }
  return document.importNode(chart, true)
}
