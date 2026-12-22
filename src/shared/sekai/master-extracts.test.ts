import { describe, expect, test } from "bun:test"
import { buildMasterExtracts, CARDS_SLIM, GACHAS_SLIM, gachaRowsExtract } from "./master-extracts"
import { buildCardsIndex } from "./indexes/use-cards-index"
import { buildGachasIndex } from "./indexes/use-gachas-index"
import { normalizeCatalogGachas } from "./indexes/gacha-catalog"

const cards = [1, 2].map((id) => ({
  id,
  characterId: id,
  cardRarityType: "rarity_4",
  attr: "cool",
  skillId: id,
  prefix: `card ${id}`,
  assetbundleName: `res00${id}`,
  specialTrainingPower1BonusFixed: 10,
  cardParameters: ["param1", "param2", "param3"].flatMap((cardParameterType, column) =>
    [2, 1].map((cardLevel) => ({ id: 9, cardId: id, cardLevel, cardParameterType, power: 100 * (column + 1) + cardLevel }))),
  specialTrainingCosts: [{ cost: { quantity: 1 } }],
  masterLessonAchieveResources: [{ resources: [1] }],
}))

const gachas = [3, 24, 25].map((id) => ({
  id,
  name: `gacha ${id}`,
  gachaType: "ceil",
  startAt: 1_700_000_000_000 + id,
  gachaPickups: [{ id: 1, gachaId: id, cardId: 1 }],
  gachaDetails: [{ id: 5, gachaId: id, cardId: 1, weight: 40, isWish: true }, { id: 6, gachaId: id, cardId: 2, weight: 60, isWish: false }],
  gachaInformation: { summary: "summary", description: "description" },
}))

describe("master extracts", () => {
  test("the cards index is the same from the slim cards as from the table", () => {
    const slim = buildMasterExtracts("cards", cards)[CARDS_SLIM.name] as typeof cards
    expect(slim[0]).not.toHaveProperty("specialTrainingCosts")
    expect(slim[0].cardParameters).toEqual({ param1: [101, 102], param2: [201, 202], param3: [301, 302] } as never)
    expect(buildCardsIndex({ cards: slim })).toEqual(buildCardsIndex({ cards }))
  })

  test("a table with lists per parameter, as tw, kr and cn have it, keeps them", () => {
    const cardParameters = { param1: [1, 2], param2: [3, 4], param3: [5, 6] }
    expect(buildMasterExtracts("cards", [{ id: 1, cardParameters }])[CARDS_SLIM.name]).toEqual([{ id: 1, cardParameters }])
  })

  test("the gachas index is the same from the slim gachas as from the table", () => {
    const slim = buildMasterExtracts("gachas", gachas)[GACHAS_SLIM.name] as object[]
    expect(slim[0]).not.toHaveProperty("gachaDetails")
    expect(slim[0]).not.toHaveProperty("gachaInformation")
    expect(buildGachasIndex({ gachas: slim })).toEqual(buildGachasIndex({ gachas }))
  })

  test("a gacha's record is the same from its few rows as from the table", () => {
    const extracts = buildMasterExtracts("gachas", gachas)
    for (const gacha of gachas) {
      const rows = extracts[gachaRowsExtract(gacha.id).name] as object[]
      expect(normalizeCatalogGachas(rows).find((row) => row.id === gacha.id)).toEqual(normalizeCatalogGachas([gacha])[0])
      expect(gachaRowsExtract(gacha.id).make(gachas)).toEqual(rows)
    }
    expect(gachaRowsExtract(24).name).not.toBe(gachaRowsExtract(25).name)
  })

  test("other tables, and data that is not a list, have none", () => {
    expect(buildMasterExtracts("events", [{ id: 1 }])).toEqual({})
    expect(buildMasterExtracts("cards", null)).toEqual({})
  })
})
