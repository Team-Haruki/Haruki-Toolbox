import { expect, test } from "bun:test"
import { renderChartSvg } from "./chart-preview"

test("the vendored engine draws a chart with its title", async () => {
  const svg = await renderChartSvg({
    sus: "#BPM01: 120\n#00008: 01\n#00014: 14\n#000360: 13\n#001360: 23",
    title: "Song & Dance",
    difficulty: "master",
    playLevel: 30,
  })
  expect(svg).toStartWith("<")
  expect(svg).toContain("Song &amp; Dance")
  expect(svg).toContain('class="slide"')
  expect(svg).toMatch(/<use href="#notes-\d+-4"/)
  // The black theme and the page's fonts come after the engine's own theme.
  expect(svg).toContain("PingFang SC")
})
