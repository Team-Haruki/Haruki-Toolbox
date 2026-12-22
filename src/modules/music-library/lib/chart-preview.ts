/**
 * In-browser static chart rendering backed by the vendored
 * pjsekai-scores-rs wasm bundle (see ../wasm/pjsekai-scores/README.md).
 * The wasm module is ~1.3 MB, so it is loaded lazily on first render and
 * shared afterwards.
 */

import chartThemeCss from "../wasm/pjsekai-scores/black.css?raw"
import { CHART_JACKET_ADDRESS, CHART_PICTURE_HOST, defineChartPictures } from "./chart-pictures"
import { CHART_WEB_FONT_CSS, stretchChartNoteMiddles } from "./chart-svg"

type ChartEngine = typeof import("../wasm/pjsekai-scores/pjsekai_scores_rs.js")

// The engine's built-in theme is the white one, whose title and labels are
// white on white; the bot renders with the black theme, so the page does too.
const CHART_STYLE_SHEET = `${chartThemeCss}\n${CHART_WEB_FONT_CSS}`

let enginePromise: Promise<ChartEngine> | null = null

async function loadChartEngine(): Promise<ChartEngine> {
  if (!enginePromise) {
    enginePromise = import("../wasm/pjsekai-scores/pjsekai_scores_rs.js").then(async (module) => {
      await module.default()
      return module
    })
    enginePromise.catch(() => {
      // Allow a retry after a failed wasm fetch instead of caching the failure.
      enginePromise = null
    })
  }

  return enginePromise
}

export type ChartSvgRequest = {
  /** Raw `.sus` chart text. */
  sus: string
  title?: string | null
  artist?: string | null
  difficulty?: string | null
  playLevel?: string | number | null
  musicId?: number | null
}

/**
 * Renders a `.sus` chart to an SVG string that asks for nothing: its pictures
 * are plain shapes until `fillChartPictures` puts the files in.
 */
export async function renderChartSvg(request: ChartSvgRequest): Promise<string> {
  const engine = await loadChartEngine()
  const score = engine.Score.fromSus(request.sus)
  try {
    setMetaField(score, "title", request.title)
    setMetaField(score, "artist", request.artist)
    setMetaField(score, "difficulty", request.difficulty)
    setMetaField(score, "playlevel", request.playLevel != null ? String(request.playLevel) : null)
    setMetaField(score, "songid", request.musicId != null ? String(request.musicId) : null)
    // Without one the engine names a picture on somebody else's host.
    setMetaField(score, "jacket", CHART_JACKET_ADDRESS)

    const drawing = new engine.Drawing()
    try {
      drawing.setNoteHost(CHART_PICTURE_HOST)
      drawing.setGenerator("Haruki Toolbox")
      drawing.setStyleSheet(CHART_STYLE_SHEET)
      return defineChartPictures(stretchChartNoteMiddles(drawing.svg(score)))
    } finally {
      drawing.free()
    }
  } finally {
    score.free()
  }
}

function setMetaField(
  // Score has a private constructor, which InstanceType<> rejects.
  score: ChartEngine["Score"]["prototype"],
  name: string,
  value: string | null | undefined,
): void {
  if (value != null && value !== "") {
    score.setMetaField(name, value)
  }
}
