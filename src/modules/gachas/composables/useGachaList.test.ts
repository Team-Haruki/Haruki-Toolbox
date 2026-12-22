import { afterEach, beforeEach, describe, expect, test } from "bun:test"
import { createPinia, setActivePinia } from "pinia"
import { effectScope, reactive, type EffectScope } from "vue"
import { buildCardsIndex } from "@/shared/sekai/indexes/use-cards-index"
import { buildGachasIndex } from "@/shared/sekai/indexes/use-gachas-index"
import { useSekaiCatalogStore } from "@/shared/sekai/catalog-store"
import { gachasQueryCodec } from "@/modules/gachas/lib/gachas-query"
import { useGachaList } from "./useGachaList"

let scope: EffectScope
/** The loads that wait for an answer, by their first file. */
let answer: Map<string, (value: unknown) => void>
let asked: string[]

const settle = () => new Promise((resolve) => setTimeout(resolve, 5))

beforeEach(() => {
  setActivePinia(createPinia())
  scope = effectScope()
  asked = []
  answer = new Map()
  const store = useSekaiCatalogStore()
  store.getResource = (async (_region: string, _key: string, files: readonly string[]) => {
    const name = files[0] ?? ""
    asked.push(name)
    return { value: await new Promise((resolve) => answer.set(name, resolve)), warning: null }
  }) as unknown as typeof store.getResource
})
afterEach(() => scope.stop())

const GACHAS = buildGachasIndex({
  gachas: [{ id: 1, name: "First", gachaType: "ceil", startAt: 1, endAt: 2, gachaPickups: [{ cardId: 7 }] }],
})
const CARDS = buildCardsIndex({ cards: [{ id: 7, characterId: 21, prefix: "Card" }], cardSupplies: [], skills: [] })

describe("the gacha list", () => {
  test("shows the gachas without waiting for the cards, which load after them", async () => {
    const list = scope.run(() => useGachaList(reactive(gachasQueryCodec.defaults())))!
    await settle()
    expect(asked).not.toContain("cards")
    expect(list.loading.value).toBe(true)

    answer.get("gachas")?.(GACHAS)
    await settle()
    expect(asked).toContain("cards")
    expect(list.loading.value).toBe(false)
    expect(list.total.value).toBe(1)
  })

  test("does not call a filter by character empty before the cards are there", async () => {
    const list = scope.run(() => useGachaList(reactive({ ...gachasQueryCodec.defaults(), chars: [21] })))!
    await settle()
    answer.get("gachas")?.(GACHAS)
    await settle()
    expect(list.total.value).toBe(0)
    expect([list.loading.value, list.ready.value]).toEqual([true, false])

    answer.get("cards")?.(CARDS)
    await settle()
    expect(list.total.value).toBe(1)
    expect([list.loading.value, list.ready.value]).toEqual([false, true])
  })
})
