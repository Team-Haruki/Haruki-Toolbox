import { describe, expect, test } from "bun:test"
import { existsSync } from "node:fs"
import { readdir } from "node:fs/promises"
import { fileURLToPath } from "node:url"
import { SEKAI_CARD_ATTRS } from "@/shared/sekai/rules/attributes"
import { SEKAI_UNITS } from "@/shared/sekai/rules/units"
import {
  resolveCardAttrIconUrl,
  resolveCardAttrRoundIconUrl,
  resolveCardFrameImageUrl,
  resolveCharacterIconUrl,
  resolveMySekaiCanvasIconUrl,
  resolveRareBirthdayImageUrl,
  resolveRareStarImageUrl,
  resolveTrainRankImageUrl,
  resolveUnitLogoUrl,
} from "./data-sources"

const PUBLIC = fileURLToPath(new URL("../../../public", import.meta.url))
const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, index) => from + index)

// A missing one would not even be a 404: the host answers with the page.
const named = new Set([
  ...range(1, 26).flatMap((id) => [resolveCharacterIconUrl(id), ...SEKAI_UNITS.map((unit) => resolveCharacterIconUrl(id, unit))]),
  ...SEKAI_UNITS.map(resolveUnitLogoUrl).filter((url) => !url.startsWith("data:")),
  ...SEKAI_CARD_ATTRS.flatMap((attr) => [resolveCardAttrIconUrl(attr), resolveCardAttrRoundIconUrl(attr)]),
  ...["rarity_1", "rarity_2", "rarity_3", "rarity_4", "rarity_birthday"].map(resolveCardFrameImageUrl),
  ...range(0, 5).map(resolveTrainRankImageUrl),
  resolveRareStarImageUrl(false),
  resolveRareStarImageUrl(true),
  resolveRareBirthdayImageUrl(),
  resolveMySekaiCanvasIconUrl(),
])

describe("the pictures that come with the site", () => {
  test("are all there", () => {
    expect([...named].filter((url) => !existsSync(`${PUBLIC}${url}`))).toEqual([])
  })

  test("are all used", async () => {
    const files = (await readdir(`${PUBLIC}/assets`, { recursive: true })).filter((file) => /\.(?:webp|svg|png)$/.test(file))
    expect(files.filter((file) => !named.has(`/assets/${file}`))).toEqual([])
  })

  // Chrome fetches a tab icon of unknown size again at every change of the address.
  test("give the browser the true size of each tab icon", async () => {
    const page = await Bun.file(new URL("../../../index.html", import.meta.url)).text()
    const icons = [...page.matchAll(/<link rel="icon"[^>]*>/g)].map(([tag]) => tag)
    expect(icons).toHaveLength(2)
    for (const tag of icons) {
      const file = Buffer.from(await Bun.file(`${PUBLIC}${tag.match(/href="([^"]+)"/)?.[1]}`).arrayBuffer())
      const isPng = file.toString("latin1", 1, 4) === "PNG"
      // An .ico writes 256 as 0.
      const [width, height] = isPng ? [file.readUInt32BE(16), file.readUInt32BE(20)] : [file[6] || 256, file[7] || 256]
      expect(tag).toContain(`sizes="${width}x${height}"`)
    }
  })
})
