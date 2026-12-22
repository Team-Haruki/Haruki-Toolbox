/**
 * SUS chart parsing for the dynamic (scrolling) preview — a TypeScript port
 * of the note/timing model from Team-Haruki/pjsekai-scores-rs 0.7.1 (MIT,
 * `src/score/sus.rs`), reduced to what the canvas player needs. Cells at the
 * same time and lane are merged in file order before slides are linked, as
 * the game does; guides merge among themselves.
 */

export type ChartFlickDirection = "up" | "left" | "right"

export type ChartVisTap = {
  time: number
  /** 0-based display lane (0..11). */
  lane: number
  width: number
  critical: boolean
  /** Trace ("trend") notes render hollow and small. */
  trace: boolean
  flick: ChartFlickDirection | null
}

/** How a hold moves from one point to the next; null is a straight line. */
export type ChartHoldEase = "in" | "out" | null

export type ChartHoldPoint = {
  time: number
  lane: number
  width: number
  /** The way from here to the next point. */
  ease: ChartHoldEase
}

/** A visible relay on a hold, at the middle of its body. */
export type ChartHoldTick = {
  time: number
  /** Middle of the hold, in lanes. */
  center: number
}

export type ChartVisHold = {
  critical: boolean
  /** The points that shape the body; a relay marked "skip" is only a tick. */
  points: ChartHoldPoint[]
  ticks: ChartHoldTick[]
  /** The end can be critical on a hold that is not. */
  endCritical: boolean
  /** Flick direction attached to the hold end, if any. */
  endFlick: ChartFlickDirection | null
  /** Whether the head/end are drawn (guides and hidden traces are not). */
  startVisible: boolean
  endVisible: boolean
}

export type ChartBarLine = {
  time: number
  bar: number
}

export type DynamicChart = {
  taps: ChartVisTap[]
  holds: ChartVisHold[]
  barLines: ChartBarLine[]
  bpmEvents: { time: number; bpm: number }[]
  /** Time of the last note (seconds from chart zero). */
  duration: number
}

/** What a cell is once the cells sharing its time and lane are merged into it. */
type NoteCategory =
  | "normal" | "long" | "relay" | "hidden-relay" | "flick" | "skip"
  | "trace" | "trace-long" | "trace-flick" | "hidden-trace" | "hidden-trace-long"
  | "guide" | "guide-hidden" | "guide-end"

type NoteCell = {
  bar: number
  /** The game looks notes up by a single-precision bar position. */
  timeKey: number
  lane: number
  width: number
  category: NoteCategory
  /** Of slides and guides. */
  channel: number | null
  critical: boolean
  direction: ChartFlickDirection
  ease: ChartHoldEase
  skip: boolean
}

/** A slide or guide from its head on. */
type NoteChain = { cells: NoteCell[]; guide: boolean }

type TimingEvent = {
  bar: number
  bpm: number | null
  barLength: number | null
}

function base36Char(char: string): number {
  const code = char.charCodeAt(0)
  if (code >= 48 && code <= 57) {
    return code - 48
  }
  if (code >= 65 && code <= 90) {
    return code - 65 + 10
  }
  if (code >= 97 && code <= 122) {
    return code - 97 + 10
  }
  return 0
}

function base36Two(text: string): number {
  return base36Char(text[0]) * 36 + base36Char(text[1])
}

/** The text without the quotes around it. */
function unquote(text: string): string {
  let start = 0
  let end = text.length
  while (start < end && text[start] === '"') start += 1
  while (end > start && text[end - 1] === '"') end -= 1
  return text.slice(start, end)
}

/** Splits score line data into (fraction-of-bar, two-char token) pairs. */
function parseScoreData(data: string): Array<[number, string]> {
  const text = unquote(data)
  const cells = Math.ceil(text.length / 2)
  const pairs: Array<[number, string]> = []
  for (let cell = 0; cell * 2 + 1 < text.length; cell += 1) {
    const pair = text.slice(cell * 2, cell * 2 + 2)
    if (pair !== "00") {
      pairs.push([cell / cells, pair])
    }
  }

  return pairs
}

const SCORE_LINE = /^#(\w+):(.*)$/
const EVENT_HEADER = /^(\d{3})02$/
const BPM_DEF_HEADER = /^BPM(..)$/
const BPM_REF_HEADER = /^(\d{3})08$/
// Lane letters are lowercase; a slide channel is one hexadecimal digit in either case.
const TAP_HEADER = /^(\d{3})1([0-9a-z])$/
const SLIDE_HEADER = /^(\d{3})([39])([0-9a-z])([0-9a-fA-F])$/
const DIRECTIONAL_HEADER = /^(\d{3})5([0-9a-z])$/
const CELL_WIDTH = /^[1-9a-e]$/
/** Lanes in the file start at 2; the ones around them carry markers. */
const FIRST_LANE = 2
const LANE_END = 14

type CellMeaning = Partial<NoteCell> & Pick<NoteCell, "category">

/** Channel 1. Code 4 is the skill marker, not a note. */
const TAP_CODES: Record<string, CellMeaning> = {
  1: { category: "normal" },
  2: { category: "normal", critical: true },
  3: { category: "skip", skip: true },
  5: { category: "trace" },
  6: { category: "trace", critical: true },
  7: { category: "hidden-trace" },
  8: { category: "hidden-trace", critical: true },
}

/** Channel 5: flicks, and how a hold bends on its way to the next point. */
const DIRECTIONAL_CODES: Record<string, CellMeaning> = {
  1: { category: "flick", direction: "up" },
  2: { category: "normal", ease: "in" },
  3: { category: "flick", direction: "left" },
  4: { category: "flick", direction: "right" },
  5: { category: "normal", ease: "out" },
  6: { category: "normal", ease: "out" },
}

const SLIDE_CODES: Record<string, CellMeaning> = {
  1: { category: "long" },
  2: { category: "normal" },
  3: { category: "relay" },
  5: { category: "hidden-relay" },
}

const GUIDE_CODES: Record<string, CellMeaning> = {
  1: { category: "guide" },
  2: { category: "guide-end" },
  3: { category: "guide-hidden" },
  5: { category: "guide-hidden" },
}

type ChartParseState = {
  cells: NoteCell[]
  events: TimingEvent[]
  bpmDefinitions: Map<number, number>
  bpmReferences: Array<{ bar: number; id: number }>
}

/** Beats per bar; a length the game cannot use counts as 4. */
function parseBarLength(data: string): number {
  const beats = Number(unquote(data))
  return beats >= 1 / 1024 && beats <= 1024 ? beats : 4
}

function parseTimingLine(header: string, data: string, state: ChartParseState): boolean {
  const eventMatch = EVENT_HEADER.exec(header)
  if (eventMatch) {
    state.events.push({ bar: Number(eventMatch[1]), bpm: null, barLength: parseBarLength(data) })
    return true
  }

  const bpmDefMatch = BPM_DEF_HEADER.exec(header)
  if (bpmDefMatch) {
    const bpm = Number(data)
    if (Number.isFinite(bpm) && bpm > 0) {
      state.bpmDefinitions.set(base36Two(bpmDefMatch[1]), bpm)
    }
    return true
  }

  const bpmRefMatch = BPM_REF_HEADER.exec(header)
  if (!bpmRefMatch) {
    return false
  }
  const baseBar = Number(bpmRefMatch[1])
  state.bpmReferences.push(...parseScoreData(data).map(([beat, token]) => ({
    bar: baseBar + beat,
    id: base36Two(token),
  })))
  return true
}

function parseNoteLine(header: string, data: string, cells: NoteCell[]): void {
  const slide = SLIDE_HEADER.exec(header)
  const tap = slide ? null : TAP_HEADER.exec(header)
  const match = slide ?? tap ?? DIRECTIONAL_HEADER.exec(header)
  if (!match) {
    return
  }

  const codes = slide ? (slide[2] === "9" ? GUIDE_CODES : SLIDE_CODES) : tap ? TAP_CODES : DIRECTIONAL_CODES
  const channel = slide ? base36Char(slide[4]) : null
  const baseBar = Number(match[1])
  const lane = base36Char(slide ? slide[3] : match[2])
  for (const [beat, [code, widthChar]] of parseScoreData(data)) {
    const meaning = codes[code]
    const width = CELL_WIDTH.test(widthChar) ? base36Char(widthChar) : 0
    if (!meaning || width === 0 || lane < FIRST_LANE || lane + width > LANE_END) {
      continue
    }
    cells.push({
      bar: baseBar + beat,
      timeKey: Math.fround(baseBar + Math.fround(beat)),
      lane,
      width,
      channel,
      critical: false,
      direction: "up",
      ease: null,
      skip: false,
      ...meaning,
    })
  }
}

function parseChartLine(rawLine: string, state: ChartParseState): void {
  const match = SCORE_LINE.exec(rawLine.trim())
  if (!match) {
    return
  }

  const header = match[1]
  const data = match[2].trim()
  if (!parseTimingLine(header, data, state)) {
    parseNoteLine(header, data, state.cells)
  }
}

function appendReferencedBpmEvents(state: ChartParseState): void {
  for (const reference of state.bpmReferences) {
    const bpm = state.bpmDefinitions.get(reference.id)
    if (bpm != null) {
      state.events.push({ bar: reference.bar, bpm, barLength: null })
    }
  }
}

export function parseDynamicChart(sus: string): DynamicChart {
  const state: ChartParseState = {
    cells: [],
    events: [],
    bpmDefinitions: new Map(),
    bpmReferences: [],
  }

  for (const rawLine of sus.split(/\r?\n/)) {
    parseChartLine(rawLine, state)
  }

  appendReferencedBpmEvents(state)
  return buildVisualization(linkNotes(state.cells), buildTiming(state.events))
}

function isGuide(cell: NoteCell): boolean {
  return cell.category === "guide" || cell.category === "guide-hidden" || cell.category === "guide-end"
}

function promote(category: NoteCategory, incoming: NoteCategory): NoteCategory {
  if (incoming === "normal") return category
  if (category === "trace" && incoming === "long") return "trace-long"
  if (category === "trace" && incoming === "flick") return "trace-flick"
  if (category === "hidden-trace" && incoming === "long") return "hidden-trace-long"
  return incoming
}

/** Adds a later cell at the same time and lane; the first one keeps its width. */
function mergeInto(cell: NoteCell, later: NoteCell): void {
  cell.category = promote(cell.category, later.category)
  cell.critical ||= later.critical
  if (later.direction !== "up") cell.direction = later.direction
  cell.ease = later.ease ?? cell.ease
  cell.channel = later.channel ?? cell.channel
}

function mergeCells(cells: NoteCell[]): NoteCell[] {
  const merged = new Map<string, NoteCell>()
  // A stable sort: the first cell of the file stays first.
  for (const cell of [...cells].sort((a, b) => a.timeKey - b.timeKey)) {
    const key = `${cell.timeKey}|${cell.lane}|${isGuide(cell)}`
    const existing = merged.get(key)
    if (existing) {
      mergeInto(existing, cell)
    } else {
      merged.set(key, { ...cell })
    }
  }

  // A guide takes its colour and bend from the note it passes through.
  for (const cell of merged.values()) {
    const note = cell.category === "guide" || cell.category === "guide-hidden"
      ? merged.get(`${cell.timeKey}|${cell.lane}|false`)
      : undefined
    if (note) {
      cell.critical = note.critical
      cell.ease = note.ease
    }
  }
  return [...merged.values()]
}

type LinkedNotes = { single: NoteCell[]; chains: NoteChain[] }

/** Port of the upstream `Score::init_notes`. */
function linkNotes(cells: NoteCell[]): LinkedNotes {
  const single: NoteCell[] = []
  const chains: NoteChain[] = []
  const open = new Map<string, NoteChain>()
  for (const cell of mergeCells(cells)) {
    if (cell.category === "skip") {
      continue
    }
    const guide = isGuide(cell)
    const key = `${guide}|${cell.channel}`
    const chain = cell.channel == null ? undefined : open.get(key)
    switch (cell.category) {
      case "long":
      case "trace-long":
      case "hidden-trace-long":
      case "guide": {
        // A new head leaves an unfinished chain as it is.
        const started = { cells: [cell], guide }
        chains.push(started)
        open.set(key, started)
        break
      }
      case "relay":
      case "hidden-relay":
      case "guide-hidden":
        chain?.cells.push(cell)
        break
      default:
        if (chain) {
          chain.cells.push(cell)
          open.delete(key)
        } else if (!guide) {
          single.push(cell)
        }
    }
  }
  return { single, chains }
}

type Timing = {
  /** Sorted (bar, cumulative seconds, bpm, barLength) checkpoints. */
  checkpoints: Array<{ bar: number; time: number; bpm: number; barLength: number }>
  lastBar: number
}

function buildTiming(events: TimingEvent[]): Timing {
  const sorted = [...events].sort((a, b) => a.bar - b.bar)
  const checkpoints: Timing["checkpoints"] = [{ bar: 0, time: 0, bpm: 120, barLength: 4 }]
  let lastBar = 0
  for (const event of sorted) {
    const previous = checkpoints[checkpoints.length - 1]
    const time = previous.time
      + (event.bar - previous.bar) * previous.barLength * 60 / previous.bpm
    checkpoints.push({
      bar: event.bar,
      time,
      bpm: event.bpm ?? previous.bpm,
      barLength: event.barLength ?? previous.barLength,
    })
    lastBar = Math.max(lastBar, event.bar)
  }

  return { checkpoints, lastBar }
}

function timeAtBar(timing: Timing, bar: number): number {
  let active = timing.checkpoints[0]
  for (const checkpoint of timing.checkpoints) {
    if (checkpoint.bar <= bar) {
      active = checkpoint
    } else {
      break
    }
  }

  return active.time + (bar - active.bar) * active.barLength * 60 / active.bpm
}

function flickOf(cell: NoteCell): ChartFlickDirection | null {
  return cell.category === "flick" || cell.category === "trace-flick" ? cell.direction : null
}

function isHiddenTrace(cell: NoteCell): boolean {
  return cell.category === "hidden-trace" || cell.category === "hidden-trace-long"
}

function buildTap(cell: NoteCell, timing: Timing): ChartVisTap {
  return {
    time: timeAtBar(timing, cell.bar),
    lane: cell.lane - FIRST_LANE,
    width: cell.width,
    critical: cell.critical,
    trace: cell.category === "trace" || cell.category === "trace-flick",
    flick: flickOf(cell),
  }
}

function buildHold({ cells, guide }: NoteChain, timing: Timing): ChartVisHold {
  const head = cells[0]
  const end = cells[cells.length - 1]
  const hold: ChartVisHold = {
    critical: head.critical,
    points: cells.filter((cell) => !cell.skip || cell === head || cell === end).map((cell) => ({
      time: timeAtBar(timing, cell.bar),
      lane: cell.lane - FIRST_LANE,
      width: cell.width,
      ease: cell.ease,
    })),
    ticks: [],
    endCritical: head.critical || end.critical,
    endFlick: flickOf(end),
    startVisible: !guide && !isHiddenTrace(head),
    endVisible: !guide && !isHiddenTrace(end),
  }
  for (const cell of cells) {
    if (cell.category === "relay") {
      const time = timeAtBar(timing, cell.bar)
      const edges = holdEdgesAtTime(hold, time)
      if (edges) {
        hold.ticks.push({ time, center: (edges.left + edges.right) / 2 })
      }
    }
  }
  return hold
}

function buildBarLines(timing: Timing, duration: number): ChartBarLine[] {
  const barLines: ChartBarLine[] = []
  for (let bar = 0; bar <= 5000; bar += 1) {
    const time = timeAtBar(timing, bar)
    if (time > duration + 2) {
      break
    }
    barLines.push({ time, bar })
  }
  return barLines
}

function buildBpmEvents(timing: Timing): { time: number; bpm: number }[] {
  const bpmEvents: { time: number; bpm: number }[] = []
  for (const checkpoint of timing.checkpoints) {
    const last = bpmEvents[bpmEvents.length - 1]
    if (last?.time === checkpoint.time) {
      // Later checkpoints at the same instant win (e.g. over the 120 default).
      last.bpm = checkpoint.bpm
    } else if (!last || last.bpm !== checkpoint.bpm) {
      bpmEvents.push({ time: checkpoint.time, bpm: checkpoint.bpm })
    }
  }
  return bpmEvents
}

function buildVisualization({ single, chains }: LinkedNotes, timing: Timing): DynamicChart {
  const taps = single
    .filter((cell) => !isHiddenTrace(cell))
    .map((cell) => buildTap(cell, timing))
    .sort((a, b) => a.time - b.time)
  const holds = chains
    .filter((chain) => chain.cells.length >= 2)
    .map((chain) => buildHold(chain, timing))
    .sort((a, b) => a.points[0].time - b.points[0].time)
  const duration = [
    ...taps.map((tap) => tap.time),
    ...holds.map((hold) => hold.points[hold.points.length - 1].time),
  ].reduce((latest, time) => Math.max(latest, time), 0)

  return {
    taps,
    holds,
    barLines: buildBarLines(timing, duration),
    bpmEvents: buildBpmEvents(timing),
    duration,
  }
}

/** The game eases the middle and the width of a hold with the same progress. */
function easedProgress(ease: ChartHoldEase, progress: number): number {
  if (ease === "in") return progress * progress
  if (ease === "out") return progress * (2 - progress)
  return progress
}

/** The left and right edge of a hold's body at the given time. */
export function holdEdgesAtTime(
  hold: ChartVisHold,
  time: number,
): { left: number; right: number } | null {
  const points = hold.points
  if (time < points[0].time || time > points[points.length - 1].time) {
    return null
  }

  for (let index = 0; index + 1 < points.length; index += 1) {
    const from = points[index]
    const to = points[index + 1]
    if (time > to.time) {
      continue
    }

    const span = to.time - from.time
    const ratio = span <= 0 ? 0 : easedProgress(from.ease, (time - from.time) / span)
    const left = from.lane + (to.lane - from.lane) * ratio
    const width = from.width + (to.width - from.width) * ratio
    return { left, right: left + width }
  }

  return null
}

const CURVE_STEPS = 12

/** When to sample a hold's edges to draw it: at its points, and along its curves. */
export function holdOutlineTimes(hold: ChartVisHold): number[] {
  return hold.points.flatMap((from, index) => {
    const to = hold.points[index + 1]
    if (!to || from.ease == null) {
      return [from.time]
    }
    return Array.from({ length: CURVE_STEPS }, (_, step) => from.time + (to.time - from.time) * step / CURVE_STEPS)
  })
}
