import { describe, expect, it } from "bun:test"
import { resolveCardAttrRoundIconUrl, resolveUnitLogoUrl } from "@/shared/sekai/data-sources"
import {
  buildDeckRecommendAreaItemOptions,
  resolveAreaItemAttrIconUrl,
  resolveUnitIconUrl,
} from "./area-item-options"

describe("deck recommend area item options", () => {
  it("groups area items by target kind and resolves max level metadata", () => {
    const options = buildDeckRecommendAreaItemOptions({
      areas: [
        { id: 10, name: "Classroom Sekai", subName: "School" },
        { id: 11, name: "Kamiyama High" },
      ],
      areaItems: [
        { id: 1, areaId: 10, name: "Ichika CD" },
        { id: 2, areaId: 10, name: "Leo/need Poster" },
        { id: 3, areaId: 11, name: "Cool Plant" },
      ],
      areaItemLevels: [
        { areaItemId: 1, level: 1, targetGameCharacterId: 1, targetUnit: "any", targetCardAttr: "any" },
        { areaItemId: 1, level: 20, targetGameCharacterId: 1, targetUnit: "any", targetCardAttr: "any" },
        { areaItemId: 2, level: 1, targetGameCharacterId: null, targetUnit: "light_sound", targetCardAttr: "any" },
        { areaItemId: 2, level: 15, targetGameCharacterId: null, targetUnit: "light_sound", targetCardAttr: "any" },
        { areaItemId: 3, level: 1, targetGameCharacterId: null, targetUnit: "any", targetCardAttr: "cool" },
      ],
      gameCharacters: [
        { id: 1, firstName: "星乃", givenName: "一歌" },
      ],
      unitProfiles: [
        { unit: "light_sound", unitProfileName: "Leo/need" },
      ],
    })

    expect(options.map((option) => ({
      id: option.id,
      kind: option.kind,
      maxLevel: option.maxLevel,
      targetLabel: option.targetLabel,
      areaName: option.areaName,
      areaSubName: option.areaSubName,
    }))).toEqual([
      {
        id: 1,
        kind: "character",
        maxLevel: 20,
        targetLabel: "星乃一歌",
        areaName: "Classroom Sekai",
        areaSubName: "School",
      },
      {
        id: 2,
        kind: "unit",
        maxLevel: 15,
        targetLabel: "Leo/need",
        areaName: "Classroom Sekai",
        areaSubName: "School",
      },
      {
        id: 3,
        kind: "attr",
        maxLevel: 1,
        targetLabel: "cool",
        areaName: "Kamiyama High",
        areaSubName: null,
      },
    ])
  })

  it("uses toolbox static images for unit and attribute icons", () => {
    // Goes through the shared resolver, so it picks up the inline SVG emblems.
    expect(resolveUnitIconUrl("light_sound")).toBe(resolveUnitLogoUrl("light_sound"))
    expect(resolveAreaItemAttrIconUrl("cool")).toBe(resolveCardAttrRoundIconUrl("cool"))
  })

  it.each([false, true])("keeps one override for all-character and multi-unit effects regardless of row order (reversed=%s)", (reverse) => {
    const levels = [1, 20].flatMap((level) => [
      { areaItemId: 56, level, targetGameCharacterId: null, targetUnit: "any", targetCardAttr: "any" },
      { areaItemId: 56, level, targetGameCharacterId: null, targetUnit: "multi_unit", targetCardAttr: "any" },
    ])
    const options = buildDeckRecommendAreaItemOptions({
      areas: [{ id: 27, name: "？？？のセカイ" }],
      areaItems: [{ id: 56, areaId: 27, name: "想いの大樹" }],
      areaItemLevels: reverse ? [...levels].reverse() : levels,
    })

    expect(options).toHaveLength(1)
    expect(options[0]).toMatchObject({
      id: 56,
      kind: "all",
      maxLevel: 20,
      targetsAllCharacters: true,
      targetsMultiUnit: true,
      targetUnit: null,
      targetLabel: null,
      iconUrl: null,
    })
  })

  it("supports a multi-unit-only item and lists an unknown target last under its raw name", () => {
    const options = buildDeckRecommendAreaItemOptions({
      areaItems: [{ id: 56, areaId: 27 }, { id: 57, areaId: 27 }],
      areaItemLevels: [
        { areaItemId: 56, level: 20, targetUnit: "multi_unit", targetCardAttr: "any" },
        { areaItemId: 57, level: 20, targetUnit: "future_unit", targetCardAttr: "any" },
      ],
    })

    expect(options).toHaveLength(2)
    expect(options[0]).toMatchObject({ kind: "all", targetsAllCharacters: false, targetsMultiUnit: true })
    expect(options[1]).toMatchObject({
      id: 57,
      kind: "unknown",
      maxLevel: 20,
      targetLabel: "future_unit",
      targetsAllCharacters: false,
      targetsMultiUnit: false,
      iconUrl: null,
    })
  })
})
