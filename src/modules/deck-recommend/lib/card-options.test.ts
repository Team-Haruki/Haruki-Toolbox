import { describe, expect, it } from "bun:test"
import { buildMasterCardOptions } from "./card-options"

describe("deck recommend card options", () => {
  it("builds broad card search keywords from card, character, unit, attribute, and rarity data", () => {
    const options = buildMasterCardOptions({
      cards: [
        {
          id: 1001,
          seq: 42,
          characterId: 1,
          cardRarityType: "rarity_4",
          attr: "cool",
          prefix: "独自の視点",
          assetbundleName: "card_1001",
        },
      ],
      cardRarities: [
        { cardRarityType: "rarity_4", maxLevel: 50, trainingMaxLevel: 60, maxSkillLevel: 4 },
      ],
      gameCharacters: [
        {
          id: 1,
          unit: "light_sound",
          firstName: "星乃",
          givenName: "一歌",
          firstNameRuby: "ほしの",
          givenNameRuby: "いちか",
          firstNameEnglish: "HOSHINO",
          givenNameEnglish: "ICHIKA",
        },
      ],
      gameCharacterUnits: [
        { gameCharacterId: 1, colorCode: "#4455dd" },
      ],
      unitProfiles: [
        { unit: "light_sound", unitName: "Leo/need", unitProfileName: "Leo/need", colorCode: "#4455dd" },
      ],
    }, "jp", "china_cdn")

    const keywords = options[0]?.keywords ?? []
    expect(keywords).toContain("#1001")
    expect(keywords).toContain("独自の視点")
    expect(keywords).toContain("ほしのいちか")
    expect(keywords).toContain("ICHIKA HOSHINO")
    expect(keywords).toContain("Leo/need")
    expect(keywords).toContain("四星")
    expect(keywords).toContain("蓝")
  })

  it("counts a Virtual Singer's card for both units and tags it with the one it supports", () => {
    const [support, original] = buildMasterCardOptions({
      cards: [
        { id: 1, characterId: 21, cardRarityType: "rarity_4", supportUnit: "light_sound" },
        { id: 2, characterId: 21, cardRarityType: "rarity_4", supportUnit: "none" },
      ],
      gameCharacters: [{ id: 21, unit: "piapro", givenName: "ミク" }],
      unitProfiles: [{ unit: "light_sound", unitName: "Leo/need" }, { unit: "piapro", unitName: "VIRTUAL SINGER" }],
    }, "jp", "china_cdn")

    expect(support).toMatchObject({ unit: "light_sound", unitProfileName: "Leo/need", units: ["piapro", "light_sound"] })
    expect(support?.keywords).toEqual(expect.arrayContaining(["Leo/need", "VIRTUAL SINGER"]))
    expect(original).toMatchObject({ unit: "piapro", units: ["piapro"] })
  })

  it("keeps a rarity the game adds and its caps, and guesses none it cannot read", () => {
    const cards = [{ id: 1, characterId: 1, cardRarityType: "rarity_5" }]
    const [option] = buildMasterCardOptions({
      cards,
      cardRarities: [{ cardRarityType: "rarity_5", maxLevel: 60, trainingMaxLevel: 70, maxSkillLevel: 5 }],
    }, "jp", "china_cdn")
    expect(option).toMatchObject({ rarity: "rarity_5", maxLevel: 70, maxSkillLevel: 5, canSpecialTrain: true })

    const [unread] = buildMasterCardOptions({ cards }, "jp", "china_cdn")
    expect(unread).toMatchObject({ rarity: "rarity_5", maxLevel: null, maxSkillLevel: null, canSpecialTrain: false })
  })
})
