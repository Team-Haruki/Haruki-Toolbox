import { describe, expect, it } from "bun:test"
import {
  buildCharacterRankOptions,
  buildMysekaiGateOptions,
  resolveDefaultEventOption,
  resolveEventCardBonusLimit,
  resolveEventSkillScoreUpLimit,
  resolveEventTotalPowerLimit,
  resolveMusicDifficultyOptions,
  resolveWorldBloomDefaultGameCharacterId,
  resolveWorldBloomGameCharacterIds,
  resolveWorldBloomSupportDeckCount,
} from "./master-options"

describe("deck recommend master option helpers", () => {
  it("uses each region's actual gate levels and omits gates with no upgrade levels", () => {
    for (const maxLevel of [40, 70]) {
      expect(buildMysekaiGateOptions({
        mysekaiGates: [
          { id: 1, unit: "light_sound", mysekaiGateType: "unit" },
          { id: 6, unit: "none", mysekaiGateType: "shuffle" },
        ],
        mysekaiGateLevels: [{ mysekaiGateId: 1, level: 1 }, { mysekaiGateId: 1, level: maxLevel }],
      }).map((option) => ({ id: option.id, maxLevel: option.maxLevel }))).toEqual([{ id: 1, maxLevel }])
    }
  })

  it("builds character rank options with per-character max ranks", () => {
    expect(buildCharacterRankOptions({
      gameCharacters: [
        { id: 2, firstName: "B", unit: "idol" },
        { id: 1, firstName: "A", unit: "light_sound" },
        { id: 3, firstName: "C", unit: "street" },
      ],
      characterRanks: [
        { characterId: 1, rank: 80 },
        { characterId: 1, rank: 90 },
        { gameCharacterId: 2, characterRank: 75 },
      ],
    }).map((option) => ({ id: option.id, label: option.label, maxRank: option.maxRank }))).toEqual([
      { id: 1, label: "A", maxRank: 90 },
      { id: 2, label: "B", maxRank: 75 },
    ])
  })

  it("builds mysekai gate options with max levels", () => {
    expect(buildMysekaiGateOptions({
      mysekaiGates: [
        { id: 2, name: "Second gate" },
        { id: 1, mysekaiGateName: "First gate" },
        { id: 3 },
      ],
      mysekaiGateLevels: [
        { mysekaiGateId: 1, level: 2 },
        { mysekaiGateId: 1, level: 5 },
        { mysekaiGateId: 2, mysekaiGateLevel: 3 },
      ],
    })).toEqual([
      { id: 1, value: "1", label: "First gate", unit: null, maxLevel: 5 },
      { id: 2, value: "2", label: "Second gate", unit: null, maxLevel: 3 },
    ])
  })

  it("formats difficulty labels in uppercase with levels", () => {
    expect(resolveMusicDifficultyOptions("74", [
      { musicId: 74, musicDifficulty: "expert", playLevel: 24 },
      { musicId: 74, musicDifficulty: "master", playLevel: 29, isPlus: true },
    ])).toEqual([
      { value: "expert", label: "EXPERT Lv.24", playLevel: 24 },
      { value: "master", label: "MASTER Lv.29+", playLevel: 29 },
    ])
  })

  it("selects the currently active event by default", () => {
    expect(resolveDefaultEventOption([
      { id: 2, value: "2", label: "future", eventType: null, assetbundleName: null, startAt: 3_000, aggregateAt: 4_000, closedAt: null },
      { id: 1, value: "1", label: "active", eventType: null, assetbundleName: null, startAt: 1_000, aggregateAt: 2_000, closedAt: null },
    ], 1_500)?.value).toBe("1")
  })

  it("returns world bloom game character chapter ids in chapter order", () => {
    expect(resolveWorldBloomGameCharacterIds("112", [
      { id: 111, eventType: "marathon" },
      { id: 112, eventType: "world_bloom" },
    ], [
      { eventId: 112, gameCharacterId: 20, worldBloomChapterType: "game_character", chapterNo: 2 },
      { eventId: 112, gameCharacterId: 18, worldBloomChapterType: "game_character", chapterNo: 1 },
      { eventId: 112, gameCharacterId: 18, worldBloomChapterType: "game_character", chapterNo: 5 },
      { eventId: 112, gameCharacterId: 99, worldBloomChapterType: "other", chapterNo: 3 },
      { eventId: 113, gameCharacterId: 19, worldBloomChapterType: "game_character", chapterNo: 1 },
    ])).toEqual([18, 20])
  })

  it("returns no chapter characters for non-world-bloom events", () => {
    expect(resolveWorldBloomGameCharacterIds("111", [
      { id: 111, eventType: "marathon" },
    ], [
      { eventId: 111, gameCharacterId: 18, worldBloomChapterType: "game_character", chapterNo: 1 },
    ])).toEqual([])
  })

  it("selects active world bloom chapter character or falls back to first chapter", () => {
    const events = [{ id: 112, eventType: "world_bloom", startAt: 1_000, aggregateAt: 5_000 }]
    const worldBlooms = [
      {
        eventId: 112,
        gameCharacterId: 18,
        worldBloomChapterType: "game_character",
        chapterNo: 1,
        chapterStartAt: 1_000,
        aggregateAt: 2_000,
      },
      {
        eventId: 112,
        gameCharacterId: 20,
        worldBloomChapterType: "game_character",
        chapterNo: 2,
        chapterStartAt: 2_000,
        aggregateAt: 3_000,
      },
    ]

    expect(resolveWorldBloomDefaultGameCharacterId("112", events, worldBlooms, 2_500)).toBe(20)
    expect(resolveWorldBloomDefaultGameCharacterId("112", events, worldBlooms, 6_000)).toBe(18)
  })

  it("resolves world bloom support deck count by turn and event id", () => {
    expect(resolveWorldBloomSupportDeckCount(null, 1)).toBe(12)
    expect(resolveWorldBloomSupportDeckCount(null, 2)).toBe(20)
    expect(resolveWorldBloomSupportDeckCount(null, 3)).toBe(25)
    expect(resolveWorldBloomSupportDeckCount(140)).toBe(12)
    expect(resolveWorldBloomSupportDeckCount(180)).toBe(20)
    expect(resolveWorldBloomSupportDeckCount(205)).toBe(25)
    expect(resolveWorldBloomSupportDeckCount(3_200_001)).toBe(25)
  })

  it("resolves event total power limits from optional master data", () => {
    expect(resolveEventTotalPowerLimit("205", [
      { id: 1, eventId: 202, upperTotalPower: 336000 },
      { id: 2, eventId: 205, upperTotalPower: 336000 },
    ])).toBe(336000)
    expect(resolveEventTotalPowerLimit("204", [
      { id: 2, eventId: 205, upperTotalPower: 336000 },
    ])).toBeNull()
    expect(resolveEventTotalPowerLimit("205", null)).toBeNull()
  })

  it("resolves event card bonus member limits from optional master data", () => {
    expect(resolveEventCardBonusLimit("180", [
      { id: 1, eventId: 180, memberCountLimit: 4 },
    ])).toBe(4)
    expect(resolveEventCardBonusLimit("181", [
      { id: 1, eventId: 180, memberCountLimit: 4 },
    ])).toBeNull()
    expect(resolveEventCardBonusLimit("180", null)).toBeNull()
  })

  it("uses direct event skill caps and preserves the legacy finale cap", () => {
    for (const rawCap of [140, 240, 300]) {
      expect(resolveEventSkillScoreUpLimit("180", [
        { id: 1, eventId: 180, scoreUpRateLimit: rawCap },
      ])).toBe(140)
      expect(resolveEventSkillScoreUpLimit("218", [
        { id: 2, eventId: 218, scoreUpRateLimit: rawCap },
      ])).toBe(rawCap)
    }
    expect(resolveEventSkillScoreUpLimit("180", null)).toBe(140)
    expect(resolveEventSkillScoreUpLimit("218", null)).toBeNull()
    expect(resolveEventSkillScoreUpLimit("181", [
      { id: 2, eventId: 218, scoreUpRateLimit: 140 },
    ])).toBeNull()
  })
})
