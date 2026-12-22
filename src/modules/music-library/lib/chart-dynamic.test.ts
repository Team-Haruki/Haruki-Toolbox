import { describe, expect, it } from "bun:test"
import { holdEdgesAtTime, holdOutlineTimes, parseDynamicChart } from "./chart-dynamic"

// 120 BPM, 4/4: one bar = 2 seconds.
const BASE_SUS = `
#BPM01: 120
#00008: 01
`

describe("parseDynamicChart", () => {
  it("parses taps with timing from bpm events", () => {
    const chart = parseDynamicChart(`${BASE_SUS}
#00014: 14
#00114: 24
`)
    expect(chart.taps).toHaveLength(2)
    expect(chart.taps[0]).toMatchObject({ time: 0, lane: 2, width: 4, critical: false, flick: null })
    expect(chart.taps[1]).toMatchObject({ time: 2, lane: 2, width: 4, critical: true })
    expect(chart.bpmEvents).toEqual([{ time: 0, bpm: 120 }])
  })

  it("merges directional flicks with their tap and keeps critical state", () => {
    const chart = parseDynamicChart(`${BASE_SUS}
#00014: 24
#00054: 14
`)
    // The tap is consumed by the directional note: one flick note remains.
    expect(chart.taps).toHaveLength(1)
    expect(chart.taps[0]).toMatchObject({ time: 0, lane: 2, critical: true, flick: "up" })
  })

  it("maps upper-left/right directional types to side flicks", () => {
    const chart = parseDynamicChart(`${BASE_SUS}
#00054: 34
#00154: 44
`)
    expect(chart.taps.map((tap) => tap.flick)).toEqual(["left", "right"])
  })

  it("chains slides into holds with relay ticks and end flicks", () => {
    const chart = parseDynamicChart(`${BASE_SUS}
#002360: 13000023
#00256: 00000043
`)
    expect(chart.holds).toHaveLength(1)
    const hold = chart.holds[0]
    expect(hold.points).toHaveLength(2)
    expect(hold.points[0]).toMatchObject({ time: 4, lane: 4, width: 3 })
    expect(hold.points[1]).toMatchObject({ time: 5.5, lane: 4, width: 3 })
    expect(hold.ticks).toEqual([])
    // Directional at the slide end position becomes the end flick.
    expect(hold.endFlick).toBe("right")
    expect(chart.duration).toBe(5.5)
  })

  it("skips skill/fever marker lanes and cancel taps", () => {
    const chart = parseDynamicChart(`${BASE_SUS}
#00010: 11
#00014: 74
`)
    expect(chart.taps).toHaveLength(0)
    expect(chart.holds).toHaveLength(0)
  })

  it("honors bar length changes when computing times", () => {
    const chart = parseDynamicChart(`${BASE_SUS}
#00002: 2
#00114: 14
`)
    // Bar 0 lasts 2 beats at 120 BPM = 1 second.
    expect(chart.taps[0].time).toBe(1)
    // A length the game cannot use counts as 4 beats.
    expect(parseDynamicChart("#00002: 1e300\n#00114: 14").taps[0].time).toBe(2)
  })
})

// The cases below follow `tests/sus_game_model.rs` of pjsekai-scores-rs 0.7.1.
describe("cells that share a time and a lane", () => {
  it("become one note with the first width and every later attribute", () => {
    expect(parseDynamicChart("#00114:13\n#00114:14").taps).toEqual([
      { time: 2, lane: 2, width: 3, critical: false, trace: false, flick: null },
    ])
    // Written on different subdivisions; "up" does not undo the earlier direction.
    expect(parseDynamicChart("#00114:0024\n#00154:00004300\n#00154:0012").taps).toEqual([
      { time: 3, lane: 2, width: 4, critical: true, trace: false, flick: "right" },
    ])
  })

  it("take their slide channel from the last cell that names one", () => {
    const chart = parseDynamicChart("#00134:33\n#001340:13\n#002340:23\n#001341:13\n#002381:23")
    expect(chart.holds).toHaveLength(1)
    expect(chart.holds[0].points.map((point) => point.lane)).toEqual([2, 6])
    // The end of the other channel has no head left: it is a note of its own.
    expect(chart.taps).toEqual([{ time: 4, lane: 2, width: 3, critical: false, trace: false, flick: null }])
  })

  it("turn a hold head into a trace when the trace comes last", () => {
    const chart = parseDynamicChart("#001320:12\n#00112:53\n#002340:22")
    expect(chart.holds).toEqual([])
    expect(chart.taps.map((tap) => tap.trace)).toEqual([true, false])
  })
})

describe("markers", () => {
  it("are not drawn as notes", () => {
    const plain = parseDynamicChart("#00114:13")
    expect(plain.taps).toHaveLength(1)
    // A skill, the fever markers and a skip on its own.
    expect(parseDynamicChart("#00114:13\n#00116:41\n#0011f:1121\n#00118:33")).toEqual(plain)
    // The codes that bend a hold are no flicks.
    for (const code of [2, 5, 6]) {
      expect(parseDynamicChart(`#00114:13\n#00154:${code}3`)).toEqual(plain)
    }
  })

  it("leave out cells outside the lanes or without a width", () => {
    expect(parseDynamicChart("#00112:101f1A1d\n#0021d:12\n#0031A:11").taps).toEqual([])
    expect(parseDynamicChart("#00112:1c\n#0021d:11").taps.map(({ lane, width }) => [lane, width])).toEqual([[0, 12], [11, 1]])
  })
})

describe("holds", () => {
  it("link one hexadecimal channel in either case, guides apart", () => {
    const { holds } = parseDynamicChart("#00132A:12\n#00192a:12\n#00234a:22\n#00294A:22")
    expect(holds.map((hold) => [hold.startVisible, hold.points.length])).toEqual([[true, 2], [false, 2]])
    expect(parseDynamicChart("#00132G:12\n#00232G:22").holds).toEqual([])
  })

  it("start over at a new head and drop a relay without one", () => {
    expect(parseDynamicChart("#000320:12\n#001340:12\n#002320:22").holds.map((hold) => hold.points.length)).toEqual([2])
    const { holds } = parseDynamicChart("#000360:32\n#001320:12\n#002320:22")
    expect(holds.map((hold) => hold.points[0].time)).toEqual([2])
  })

  it("take the critical colour from the head, and the end may have its own", () => {
    const chart = "#000320:12\n#00114:22\n#001340:32\n#00216:22\n#002360:22"
    expect(parseDynamicChart(chart).holds[0]).toMatchObject({ critical: false, endCritical: true })
    expect(parseDynamicChart(`#00012:22\n${chart}`).holds[0]).toMatchObject({ critical: true, endCritical: true })
  })

  it("show no tick for a hidden relay, and none on a guide", () => {
    expect(parseDynamicChart("#000320:12\n#001340:52\n#002380:22").holds[0]).toMatchObject({ ticks: [], points: { length: 3 } })
    expect(parseDynamicChart("#000920:12\n#001940:32\n#002980:22").holds[0]).toMatchObject({ ticks: [], points: { length: 3 } })
  })

  it("do not draw a hidden head or end", () => {
    const [hold] = parseDynamicChart("#00012:82\n#000320:12\n#001320:22\n#00112:72").holds
    expect(hold).toMatchObject({ startVisible: false, endVisible: false })
  })

  it("give a guide the colour and bend of the note it starts on", () => {
    const chart = parseDynamicChart("#000920:12\n#001980:22\n#00012:23\n#00052:23")
    expect(chart.holds[0]).toMatchObject({ critical: true, startVisible: false, points: [{ width: 2, ease: "in" }, {}] })
    expect(chart.taps).toHaveLength(1)
  })

  it("bend between two points, and carry a skipped relay on the curve", () => {
    // Lane 0 to 6 over two bars, slow at first; the relay is written in lane 2.
    const [hold] = parseDynamicChart("#00052:22\n#000320:12\n#00114:33\n#001340:32\n#002380:24").holds
    expect(hold.points).toHaveLength(2)
    expect(holdEdgesAtTime(hold, 2)).toEqual({ left: 1.5, right: 4 })
    expect(hold.ticks).toEqual([{ time: 2, center: 2.75 }])
    expect(holdOutlineTimes(hold)).toHaveLength(13)

    const [out] = parseDynamicChart("#00052:52\n#000320:12\n#002380:22").holds
    expect(holdEdgesAtTime(out, 2)).toEqual({ left: 4.5, right: 6.5 })
  })
})

describe("holdEdgesAtTime", () => {
  it("interpolates lanes linearly between hold points", () => {
    const chart = parseDynamicChart(`${BASE_SUS}
#002360: 13
#003340: 23
`)
    const hold = chart.holds[0]
    expect(hold.points[0]).toMatchObject({ time: 4, lane: 4 })
    expect(hold.points[1]).toMatchObject({ time: 6, lane: 2 })
    expect(holdEdgesAtTime(hold, 5)).toEqual({ left: 3, right: 6 })
    expect(holdEdgesAtTime(hold, 7)).toBeNull()
  })
})
