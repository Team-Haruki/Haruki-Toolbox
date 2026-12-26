import { afterEach, beforeEach, describe, expect, spyOn, test, type Mock } from "bun:test"
import { buildCharactersIndex } from "../catalog-resources"
import { buildCardsIndex } from "../indexes/use-cards-index"
import { classifyAreaItemTarget, collectUserAreaItemLevels, parseAreaItemLevels } from "./area-items"
import { normalizeAttrName, readSekaiCardAttr, resolveCardAttrColor } from "./attributes"
import { readMysekaiGateUnits } from "./gates"
import { cardRarityHasTrainedArt, isCardRarityType, resolveCardRareCount, resolveCardRarityRank } from "./rarity"
import { readCardRarityCaps } from "./rarity-caps"
import { collectVirtualSingerIds, isKnownCharacterId, knownCharacterUnit, listRosterIds } from "./roster"
import {
  compareUnits,
  isSekaiUnit,
  normalizeUnitName,
  readSekaiUnit,
  resolveCardUnits,
  resolveUnitColor,
  SEKAI_UNITS,
} from "./units"

const NEW_UNIT = "seventh_unit"
const NEW_CHARACTER_ID = 27
const NEW_RARITY = "rarity_5"

describe("units", () => {
  test("collapses the long names and reads any, none and nothing as no unit", () => {
    expect(["light_sound_club", "more_more_jump", "vivid_bad_squad", "wonderlands_x_showtime", "25_ji_night_cord_de"]
      .map(normalizeUnitName)).toEqual(["light_sound", "idol", "street", "theme_park", "school_refusal"])
    expect(["any", "none", "", undefined, null, 3].map(normalizeUnitName)).toEqual(["", "", "", "", "", ""])
    expect(normalizeUnitName(" Piapro ")).toBe("piapro")
    expect(normalizeUnitName("constructor")).toBe("constructor")
  })

  test("a Virtual Singer's card counts for their own unit and the one it supports", () => {
    expect(resolveCardUnits("piapro", "light_sound")).toEqual(["piapro", "light_sound"])
    expect(resolveCardUnits("piapro", "none")).toEqual(["piapro"])
    expect(resolveCardUnits("piapro", "piapro")).toEqual(["piapro"])
    expect(resolveCardUnits("idol", undefined)).toEqual(["idol"])
    expect(resolveCardUnits(null, "")).toEqual([])
  })

  test("has a colour per unit, not the colour of one member", () => {
    expect(resolveUnitColor("light_sound")).toBe("#4455DD")
    expect(SEKAI_UNITS.every((unit) => resolveUnitColor(unit) != null)).toBe(true)
  })
})

describe("roster", () => {
  test("follows the server's characters and falls back to the known ones", () => {
    expect(listRosterIds([3, 1, 2])).toEqual([1, 2, 3])
    expect(listRosterIds([])).toHaveLength(26)
    expect([...collectVirtualSingerIds([{ id: 1, unit: "light_sound" }, { id: 30, unit: "piapro" }])]).toEqual([30])
    expect([...collectVirtualSingerIds([])]).toEqual([21, 22, 23, 24, 25, 26])
  })

  test("a known character's unit is known without the server's table", () => {
    expect([1, 4, 5, 9, 16, 17, 20, 21, 26].map(knownCharacterUnit)).toEqual([
      "light_sound", "light_sound", "idol", "street", "theme_park", "school_refusal", "school_refusal", "piapro", "piapro",
    ])
    expect([0, 27, 1.5].map(knownCharacterUnit)).toEqual([null, null, null])
  })
})

describe("attributes and rarities", () => {
  test("read no attribute as nothing", () => {
    expect([" Cool ", "any", "", null].map(normalizeAttrName)).toEqual(["cool", "", "", ""])
    expect(resolveCardAttrColor("cute")).toBe("#FF6BA1")
  })

  test("rank birthday cards between 3 and 4 stars, like cardRarities.seq", () => {
    expect(["rarity_4", "rarity_birthday", "rarity_1", "rarity_3", "rarity_2"]
      .sort((a, b) => resolveCardRarityRank(a) - resolveCardRarityRank(b)))
      .toEqual(["rarity_1", "rarity_2", "rarity_3", "rarity_birthday", "rarity_4"])
  })

  test("read the caps of a rarity with and without training", () => {
    const caps = readCardRarityCaps([
      { cardRarityType: "rarity_2", maxLevel: 30, maxSkillLevel: 4 },
      { cardRarityType: "rarity_4", maxLevel: 50, trainingMaxLevel: 60, maxSkillLevel: 4 },
      { maxLevel: 99 },
    ])
    expect(caps.get("rarity_2")).toEqual({ maxLevel: 30, trainingMaxLevel: null, maxSkillLevel: 4 })
    expect(caps.get("rarity_4")).toEqual({ maxLevel: 60, trainingMaxLevel: 60, maxSkillLevel: 4 })
    expect(caps.size).toBe(2)
    expect(readCardRarityCaps(undefined).size).toBe(0)
  })
})

describe("area items", () => {
  const target = (row: Record<string, unknown>) => classifyAreaItemTarget(
    parseAreaItemLevels([{ areaItemId: 1, level: 1, ...row }])[0]!,
  )

  test("names the one target of a row", () => {
    expect(target({ targetGameCharacterId: 5, targetUnit: "any", targetCardAttr: "any" })).toEqual({ type: "character", characterId: 5 })
    expect(target({ targetUnit: "light_sound_club", targetCardAttr: "any" })).toEqual({ type: "unit", unit: "light_sound" })
    expect(target({ targetUnit: "any", targetCardAttr: "cool" })).toEqual({ type: "attr", attr: "cool" })
    expect(target({ targetUnit: "any", targetCardAttr: "any" })).toEqual({ type: "all" })
    expect(target({ targetUnit: "multi_unit", targetCardAttr: "any" })).toEqual({ type: "multi_unit" })
  })

  test("does not read a row without targets or with several as something else", () => {
    expect(target({})).toEqual({ type: "unknown", value: "" })
    expect(target({ targetUnit: "street", targetCardAttr: "cool" })).toEqual({ type: "unknown", value: "street + cool" })
    expect(target({ targetGameCharacterId: 21, targetUnit: "street" })).toEqual({ type: "unknown", value: "#21 + street" })
  })

  test("skips rows without an item or a level", () => {
    expect(parseAreaItemLevels([{ areaItemId: 1 }, { level: 1 }, { areaItemId: 0, level: 1 }, null])).toEqual([])
    expect(parseAreaItemLevels(undefined)).toEqual([])
  })

  test("keeps the highest owned level per item across areas", () => {
    const levels = collectUserAreaItemLevels([
      { areaId: 5, areaItems: [{ areaItemId: 1, level: 3 }, { areaItemId: 2, level: 6 }] },
      { areaId: 6, areaItems: [{ areaItemId: 1, level: 5 }, { areaItemId: 0, level: 4 }, { level: 2 }] },
      { areaId: 7, areaItems: [] },
    ])
    expect([...levels]).toEqual([[1, 5], [2, 6]])
  })
})

describe("gates", () => {
  test("reads the boosted unit, and none for the shuffle gate", () => {
    expect([...readMysekaiGateUnits([{ id: 1, unit: "light_sound" }, { id: 6, unit: "none" }, { unit: "idol" }])])
      .toEqual([[1, "light_sound"], [6, ""]])
  })
})

describe("a member the game adds after this build", () => {
  let consoleError: Mock<typeof console.error>

  beforeEach(() => {
    consoleError = spyOn(console, "error").mockImplementation(() => {})
  })

  afterEach(() => {
    consoleError.mockRestore()
  })

  const reports = () => consoleError.mock.calls.map(([message]) => String(message))

  test("a unit keeps its raw name behind the known ones", () => {
    expect(isSekaiUnit(NEW_UNIT)).toBe(false)
    expect(readSekaiUnit(NEW_UNIT)).toBeNull()
    expect(normalizeUnitName(NEW_UNIT)).toBe(NEW_UNIT)
    expect([NEW_UNIT, "piapro", "street"].sort(compareUnits)).toEqual(["street", "piapro", NEW_UNIT])
    expect(resolveUnitColor(NEW_UNIT)).toBeNull()
    expect(classifyAreaItemTarget({ targetUnit: NEW_UNIT, targetCardAttr: "any", targetGameCharacterId: 0 }))
      .toEqual({ type: "unknown", value: NEW_UNIT })
    expect(readMysekaiGateUnits([{ id: 7, unit: NEW_UNIT }]).get(7)).toBe(NEW_UNIT)
  })

  test("a character is listed, and reported with its unit", () => {
    const index = buildCharactersIndex({
      gameCharacters: [
        { id: 1, firstName: "星乃", givenName: "一歌", unit: "light_sound" },
        { id: NEW_CHARACTER_ID, firstName: "New", unit: NEW_UNIT },
      ],
    })

    expect(isKnownCharacterId(NEW_CHARACTER_ID)).toBe(false)
    expect(listRosterIds(index.characterMap.keys())).toEqual([1, NEW_CHARACTER_ID])
    expect(index.characterMap.get(NEW_CHARACTER_ID)?.unit).toBe(NEW_UNIT)
    expect(reports()).toEqual([
      `[master-data] gameCharacters.id has values this build does not know: ${NEW_CHARACTER_ID}`,
      `[master-data] gameCharacters.unit has values this build does not know: ${NEW_UNIT}`,
    ])
  })

  test("a rarity and an attribute are reported, and the card keeps its stars", () => {
    const index = buildCardsIndex({
      cards: [{ id: 1, characterId: 1, cardRarityType: NEW_RARITY, attr: "seventh_attr", assetbundleName: "res001_no001" }],
    })

    expect(isCardRarityType(NEW_RARITY)).toBe(false)
    expect(readSekaiCardAttr("seventh_attr")).toBeNull()
    expect(index.list[0]).toMatchObject({ cardRarityType: NEW_RARITY, attr: "seventh_attr" })
    expect(resolveCardRareCount(NEW_RARITY)).toBe(5)
    expect(cardRarityHasTrainedArt(NEW_RARITY)).toBe(false)
    expect(resolveCardRarityRank(NEW_RARITY)).toBeGreaterThan(resolveCardRarityRank("rarity_4"))
    expect(readCardRarityCaps([{ cardRarityType: NEW_RARITY, maxLevel: 70 }]).get(NEW_RARITY)?.maxLevel).toBe(70)
    expect(reports()).toEqual([
      "[master-data] cards.attr has values this build does not know: seventh_attr",
      `[master-data] cards.cardRarityType has values this build does not know: ${NEW_RARITY}`,
    ])
  })
})
