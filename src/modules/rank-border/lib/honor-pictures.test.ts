import { expect, test } from "bun:test"
import { existsSync } from "node:fs"
import { fileURLToPath } from "node:url"
import { HONOR_BONDS_MASK_URL } from "./rank-border-constants"

const PUBLIC = fileURLToPath(new URL("../../../../public", import.meta.url))
const range = (to: number) => Array.from({ length: to }, (_, index) => index + 1)

test("the honor layers that come with the site are all there", async () => {
  const source = await Bun.file(new URL("./honor-visuals.ts", import.meta.url)).text()
  const named = [...source.matchAll(/["`](\/rank-border\/honor\/[^"`]+)["`]/g)].map(([, url]) => url)
  expect(named.length).toBeGreaterThan(5)

  const urls = [HONOR_BONDS_MASK_URL, ...named].flatMap((url) => {
    if (url.includes("CharacterId}")) return range(26).map((id) => url.replace(/\$\{[^}]+\}/, String(id)))
    if (url.includes("mode[0]")) return range(4).flatMap((rank) => ["s", "m"].map((mode) => url.replace("${mode[0]}", mode).replace("${rarityRank}", String(rank))))
    if (url.includes("honorRarityRank")) return range(4).map((rank) => url.replace(/\$\{[^}]+\}/, String(rank)))
    return [url]
  })
  expect(urls.filter((url) => url.includes("${"))).toEqual([])
  expect(urls.filter((url) => !existsSync(`${PUBLIC}${url}`))).toEqual([])
})
