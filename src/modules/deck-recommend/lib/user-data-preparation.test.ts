import { describe, expect, it } from "bun:test"
import { applyChallengeScoreDelta, createPreparedDeckRecommendUserDataString } from "./user-data-preparation"
import { createDefaultCardTrainingConfig } from "./training-config"

describe("deck recommend user data preparation", () => {
  const masterData = {
    cards: [
      {
        id: 100,
        characterId: 1,
        cardRarityType: "rarity_4",
        attr: "happy",
      },
      {
        id: 101,
        characterId: 1,
        cardRarityType: "rarity_4",
        attr: "cool",
      },
      {
        id: 102,
        characterId: 2,
        cardRarityType: "rarity_4",
        attr: "cool",
      },
      {
        id: 103,
        characterId: 3,
        cardRarityType: "rarity_4",
        attr: "pure",
      },
    ],
    cardRarities: [
      {
        cardRarityType: "rarity_4",
        maxLevel: 50,
        trainingMaxLevel: 60,
        maxSkillLevel: 4,
      },
    ],
    cardEpisodes: [
      {
        id: 1001,
        cardId: 100,
        cardEpisodePartType: "first_part",
      },
      {
        id: 1002,
        cardId: 100,
        cardEpisodePartType: "second_part",
      },
    ],
    gameCharacters: [
      {
        id: 1,
        unit: "idol",
      },
      {
        id: 2,
        unit: "street",
      },
      {
        id: 3,
        unit: "theme_park",
      },
    ],
    characterRanks: [
      { characterId: 1, rank: 80 },
      { characterId: 1, rank: 90 },
      { characterId: 2, rank: 80 },
      { characterId: 3, rank: 70 },
    ],
    areaItems: [
      { id: 1, areaId: 10 },
      { id: 2, areaId: 11 },
      { id: 3, areaId: 12 },
    ],
    areaItemLevels: [
      { areaItemId: 1, level: 1 },
      { areaItemId: 1, level: 15 },
      { areaItemId: 2, level: 1 },
      { areaItemId: 2, level: 20 },
      { areaItemId: 3, level: 1 },
      { areaItemId: 3, level: 10 },
    ],
    mysekaiGates: [
      { id: 1 },
      { id: 2 },
    ],
    mysekaiGateLevels: [
      { mysekaiGateId: 1, level: 1 },
      { mysekaiGateId: 1, level: 5 },
      { mysekaiGateId: 2, level: 1 },
      { mysekaiGateId: 2, level: 3 },
    ],
  }

  it("calculates challenge score delta from live score", () => {
    expect(applyChallengeScoreDelta(
      [{ score: 10, live_score: 12345 }],
      { userChallengeLiveSoloResults: [{ characterId: "1", highScore: "12000" }] },
      1,
    )).toEqual([{ score: 10, live_score: 12345, challenge_score_delta: 345 }])
  })

  it("forwards precise single-card training overrides to the wasm engine", () => {
    const prepared = createPreparedDeckRecommendUserDataString({
      masterData,
      userData: {
        userCards: [
          {
            cardId: 100,
            level: 1,
            skillLevel: 1,
            masterRank: 0,
            episodes: [],
          },
        ],
      },
      singleCardOverrides: [
        {
          cardId: 100,
          disabled: false,
          level: 55,
          skillLevel: 3,
          masterRank: 2,
          episodeState: "both",
          canvas: true,
        },
      ],
    })

    expect(prepared.singleCardConfigs).toEqual([
      {
        card_id: 100,
        canvas: true,
        level: 55,
        skill_level: 3,
        master_rank: 2,
        episode_read_count: 2,
      },
    ])
  })

  it("maps locked episodes to an exact zero read-count override", () => {
    const prepared = createPreparedDeckRecommendUserDataString({
      masterData,
      userData: {
        userCards: [
          {
            cardId: 100,
            level: 60,
            skillLevel: 4,
            masterRank: 5,
            episodes: [
              {
                cardEpisodeId: 1001,
                scenarioStatus: "already_read",
              },
            ],
          },
        ],
      },
      singleCardOverrides: [
        {
          cardId: 100,
          disabled: false,
          level: null,
          skillLevel: null,
          masterRank: null,
          episodeState: "none",
          canvas: false,
        },
      ],
    })

    expect(prepared.singleCardConfigs).toEqual([
      {
        card_id: 100,
        canvas: false,
        episode_read_count: 0,
      },
    ])
  })

  it("omits unset single-card episode overrides", () => {
    const prepared = createPreparedDeckRecommendUserDataString({
      masterData,
      userData: {
        userCards: [
          {
            cardId: 100,
          },
        ],
      },
      singleCardOverrides: [
        {
          cardId: 100,
          disabled: false,
          level: null,
          skillLevel: null,
          masterRank: null,
          episodeState: null,
          canvas: true,
        },
      ],
    })

    expect(prepared.singleCardConfigs).toEqual([
      {
        card_id: 100,
        canvas: true,
      },
    ])
  })

  it("inherits rarity training defaults before applying precise single-card overrides", () => {
    const prepared = createPreparedDeckRecommendUserDataString({
      masterData,
      userData: {
        userCards: [
          {
            cardId: 100,
          },
        ],
      },
      trainingConfig: createDefaultCardTrainingConfig(),
      singleCardOverrides: [
        {
          cardId: 100,
          disabled: false,
          level: null,
          skillLevel: 2,
          masterRank: null,
          episodeState: null,
          canvas: null,
        },
      ],
    })

    expect(prepared.singleCardConfigs).toEqual([
      {
        card_id: 100,
        disable: false,
        level_max: true,
        episode_read: true,
        master_max: false,
        skill_max: false,
        canvas: true,
        skill_level: 2,
      },
    ])
  })

  it("filters user cards by any selected unit and any selected attribute", () => {
    const prepared = createPreparedDeckRecommendUserDataString({
      masterData,
      userData: {
        userCards: [
          { cardId: 100 },
          { cardId: 101 },
          { cardId: 102 },
          { cardId: 103 },
        ],
      },
      unitFilters: ["idol", "street"],
      attrFilters: ["cool"],
    })

    const userData = JSON.parse(prepared.userDataString) as { userCards: Array<{ cardId: number }> }

    expect(userData.userCards.map((card) => card.cardId)).toEqual([101, 102])
  })

  it("keeps a Virtual Singer's support card under both of its units", () => {
    const cardIdsFor = (unitFilters: ("piapro" | "idol" | "street")[]) => {
      const prepared = createPreparedDeckRecommendUserDataString({
        masterData: {
          ...masterData,
          cards: [
            ...masterData.cards,
            { id: 104, characterId: 21, cardRarityType: "rarity_4", attr: "cool", supportUnit: "idol" },
            { id: 105, characterId: 21, cardRarityType: "rarity_4", attr: "cool", supportUnit: "none" },
          ],
          gameCharacters: [...masterData.gameCharacters, { id: 21, unit: "piapro" }],
        },
        userData: { userCards: [100, 101, 102, 103, 104, 105].map((cardId) => ({ cardId })) },
        unitFilters,
      })
      const userData = JSON.parse(prepared.userDataString) as { userCards: Array<{ cardId: number }> }
      return userData.userCards.map((card) => card.cardId)
    }

    expect(cardIdsFor(["piapro"])).toEqual([104, 105])
    expect(cardIdsFor(["idol"])).toEqual([100, 101, 104])
    expect(cardIdsFor(["street"])).toEqual([102])
  })

  it("filters user cards by selected characters", () => {
    const prepared = createPreparedDeckRecommendUserDataString({
      masterData,
      userData: {
        userCards: [
          { cardId: 100 },
          { cardId: 101 },
          { cardId: 102 },
          { cardId: 103 },
        ],
      },
      characterFilters: [1, 3],
    })

    const userData = JSON.parse(prepared.userDataString) as { userCards: Array<{ cardId: number }> }

    expect(userData.userCards.map((card) => card.cardId)).toEqual([100, 101, 103])
  })

  it("filters out user cards missing from target master data without selected filters", () => {
    const prepared = createPreparedDeckRecommendUserDataString({
      masterData,
      userData: {
        userCards: [
          { cardId: 100 },
          { cardId: 999 },
        ],
      },
    })

    const userData = JSON.parse(prepared.userDataString) as { userCards: Array<{ cardId: number }> }

    expect(userData.userCards.map((card) => card.cardId)).toEqual([100])
  })

  it("applies uniform character rank overrides to all master characters", () => {
    const prepared = createPreparedDeckRecommendUserDataString({
      masterData,
      userData: {
        userCards: [],
        userCharacters: [{ characterId: 1, characterRank: 12 }],
      },
      characterRank: 85,
    })

    const userData = JSON.parse(prepared.userDataString) as { userCharacters: Array<{ characterId: number; characterRank: number }> }

    expect(userData.userCharacters).toEqual([
      { characterId: 1, characterRank: 85 },
      { characterId: 2, characterRank: 80 },
      { characterId: 3, characterRank: 70 },
    ])
  })

  it("lets per-character rank overrides take priority over uniform rank overrides", () => {
    const prepared = createPreparedDeckRecommendUserDataString({
      masterData,
      userData: {
        userCards: [],
        userCharacters: [{ characterId: 1, characterRank: 12 }],
      },
      characterRank: 50,
      characterRankOverrides: [
        { characterId: 1, rank: 999 },
        { characterId: 2, rank: 60 },
        { characterId: 99, rank: 60 },
      ],
    })

    const userData = JSON.parse(prepared.userDataString) as { userCharacters: Array<{ characterId: number; characterRank: number }> }

    expect(userData.userCharacters).toEqual([
      { characterId: 1, characterRank: 90 },
      { characterId: 2, characterRank: 60 },
      { characterId: 3, characterRank: 50 },
    ])
  })

  it("applies uniform mysekai gate level overrides and synthesizes missing gates", () => {
    const prepared = createPreparedDeckRecommendUserDataString({
      masterData,
      userData: {
        userCards: [],
        userMysekaiGates: [{ mysekaiGateId: 1, mysekaiGateLevel: 2, isSettingAtHomeSite: false }],
      },
      mysekaiGateLevel: 4,
    })

    const userData = JSON.parse(prepared.userDataString) as {
      userMysekaiGates: Array<{
        mysekaiGateId: number
        mysekaiGateSkinId?: number
        mysekaiGateLevel: number
        visitCount?: number
        isSettingAtHomeSite?: boolean
      }>
    }

    expect(userData.userMysekaiGates).toEqual([
      { mysekaiGateId: 1, mysekaiGateLevel: 4, isSettingAtHomeSite: false },
      { mysekaiGateId: 2, mysekaiGateSkinId: 0, mysekaiGateLevel: 3, visitCount: 0, isSettingAtHomeSite: true },
    ])
  })

  it("lets per-gate level overrides take priority over uniform gate overrides", () => {
    const prepared = createPreparedDeckRecommendUserDataString({
      masterData,
      userData: {
        userCards: [],
        userMysekaiGates: [{ mysekaiGateId: 1, mysekaiGateLevel: 2 }],
      },
      mysekaiGateLevel: 2,
      mysekaiGateLevelOverrides: [
        { mysekaiGateId: 1, level: 999 },
        { mysekaiGateId: 2, level: 1 },
        { mysekaiGateId: 99, level: 5 },
      ],
    })

    const userData = JSON.parse(prepared.userDataString) as { userMysekaiGates: Array<{ mysekaiGateId: number; mysekaiGateLevel: number }> }

    expect(userData.userMysekaiGates.map((gate) => ({
      mysekaiGateId: gate.mysekaiGateId,
      mysekaiGateLevel: gate.mysekaiGateLevel,
    }))).toEqual([
      { mysekaiGateId: 1, mysekaiGateLevel: 5 },
      { mysekaiGateId: 2, mysekaiGateLevel: 1 },
    ])
  })

  it("keeps non-upgradable gates unchanged while clamping level overrides to regional master data", () => {
    const shuffleGate = { mysekaiGateId: 6, mysekaiGateLevel: 1, isSettingAtHomeSite: true }
    for (const maxLevel of [40, 70]) {
      const prepared = createPreparedDeckRecommendUserDataString({
        masterData: {
          ...masterData,
          mysekaiGates: [{ id: 1 }, { id: 6, unit: "none", mysekaiGateType: "shuffle" }],
          mysekaiGateLevels: [{ mysekaiGateId: 1, level: 1 }, { mysekaiGateId: 1, level: maxLevel }],
        },
        userData: { userCards: [], userMysekaiGates: [shuffleGate] },
        mysekaiGateLevel: 99,
        mysekaiGateLevelOverrides: [{ mysekaiGateId: 6, level: 99 }],
      })
      const userData = JSON.parse(prepared.userDataString) as {
        userMysekaiGates: Array<{ mysekaiGateId: number; mysekaiGateLevel: number }>
      }
      expect(userData.userMysekaiGates).toHaveLength(2)
      expect(userData.userMysekaiGates[0]).toEqual(shuffleGate)
      expect(userData.userMysekaiGates[1]).toMatchObject({ mysekaiGateId: 1, mysekaiGateLevel: maxLevel })
    }
  })

  it("does not synthesize a gate without level data", () => {
    const prepared = createPreparedDeckRecommendUserDataString({
      masterData: {
        ...masterData,
        mysekaiGates: [{ id: 6, unit: "none", mysekaiGateType: "shuffle" }],
        mysekaiGateLevels: [],
      },
      userData: { userCards: [], userMysekaiGates: [] },
      mysekaiGateLevel: 70,
      mysekaiGateLevelOverrides: [{ mysekaiGateId: 6, level: 70 }],
    })
    expect(JSON.parse(prepared.userDataString).userMysekaiGates).toEqual([])
  })

  it("applies uniform mysekai fixture bonus rates to all master characters", () => {
    const prepared = createPreparedDeckRecommendUserDataString({
      masterData,
      userData: {
        userCards: [],
        userMysekaiFixtureGameCharacterPerformanceBonuses: [
          { gameCharacterId: 1, totalBonusRate: 15, source: "kept" },
        ],
      },
      mysekaiFixtureBonusRate: 30,
    })

    const userData = JSON.parse(prepared.userDataString) as {
      userMysekaiFixtureGameCharacterPerformanceBonuses: Array<{
        gameCharacterId: number
        totalBonusRate: number
        source?: string
      }>
    }

    expect(userData.userMysekaiFixtureGameCharacterPerformanceBonuses).toEqual([
      { gameCharacterId: 1, totalBonusRate: 30, source: "kept" },
      { gameCharacterId: 2, totalBonusRate: 30 },
      { gameCharacterId: 3, totalBonusRate: 30 },
    ])
  })

  it("lets per-character mysekai fixture bonus rates take priority over uniform rates", () => {
    const prepared = createPreparedDeckRecommendUserDataString({
      masterData,
      userData: {
        userCards: [],
        userMysekaiFixtureGameCharacterPerformanceBonuses: [
          { gameCharacterId: 1, totalBonusRate: 15 },
          { gameCharacterId: 2, totalBonusRate: 20 },
        ],
      },
      mysekaiFixtureBonusRate: 30,
      mysekaiFixtureBonusRateOverrides: [
        { characterId: 2, totalBonusRate: 6 },
        { characterId: 3, totalBonusRate: 0 },
      ],
    })

    const userData = JSON.parse(prepared.userDataString) as {
      userMysekaiFixtureGameCharacterPerformanceBonuses: Array<{ gameCharacterId: number; totalBonusRate: number }>
    }

    expect(userData.userMysekaiFixtureGameCharacterPerformanceBonuses).toEqual([
      { gameCharacterId: 1, totalBonusRate: 30 },
      { gameCharacterId: 2, totalBonusRate: 6 },
      { gameCharacterId: 3, totalBonusRate: 0 },
    ])
  })

  it("ignores invalid mysekai fixture bonus rate overrides", () => {
    const prepared = createPreparedDeckRecommendUserDataString({
      masterData,
      userData: {
        userCards: [],
        userMysekaiFixtureGameCharacterPerformanceBonuses: [
          { gameCharacterId: 1, totalBonusRate: 15 },
        ],
      },
      mysekaiFixtureBonusRate: 101,
      mysekaiFixtureBonusRateOverrides: [
        { characterId: 2, totalBonusRate: 101 },
        { characterId: 99, totalBonusRate: 30 },
      ],
    })

    const userData = JSON.parse(prepared.userDataString) as {
      userMysekaiFixtureGameCharacterPerformanceBonuses: Array<{ gameCharacterId: number; totalBonusRate: number }>
    }

    expect(userData.userMysekaiFixtureGameCharacterPerformanceBonuses).toEqual([
      { gameCharacterId: 1, totalBonusRate: 15 },
    ])
  })

  it("clamps area item level overrides to master max levels", () => {
    const prepared = createPreparedDeckRecommendUserDataString({
      masterData,
      userData: {
        userCards: [],
        userAreas: [
          {
            areaId: 10,
            actionSets: [{ id: 100, status: "already_read" }],
            areaItems: [
              { areaItemId: 1, level: 12 },
            ],
            userAreaStatus: { areaId: 10, status: "released" },
          },
          {
            areaId: 11,
            areaItems: [
              { areaItemId: 2, level: 5 },
            ],
          },
        ],
      },
      areaItemLevel: 20,
    })

    const userData = JSON.parse(prepared.userDataString) as {
      userAreas: Array<{
        areaId: number
        actionSets?: Array<{ id: number; status: string }>
        areaItems: Array<{ areaItemId: number; level: number }>
        userAreaStatus?: { areaId: number; status: string }
      }>
    }

    expect(userData.userAreas).toEqual([
      {
        areaId: 10,
        actionSets: [{ id: 100, status: "already_read" }],
        areaItems: [{ areaItemId: 1, level: 15 }],
        userAreaStatus: { areaId: 10, status: "released" },
      },
      {
        areaId: 11,
        areaItems: [{ areaItemId: 2, level: 20 }],
      },
      {
        areaId: 12,
        actionSets: [],
        areaItems: [{ areaItemId: 3, level: 10 }],
        userAreaStatus: { areaId: 12, status: "released" },
      },
    ])
  })

  it("applies one level override for a multi-effect item without changing master effect rows", () => {
    const areaItemLevels = [1, 20].flatMap((level) => [
      { areaItemId: 56, level, targetUnit: "any", targetCardAttr: "any" },
      { areaItemId: 56, level, targetUnit: "multi_unit", targetCardAttr: "any" },
    ])
    const originalLevels = structuredClone(areaItemLevels)
    const prepared = createPreparedDeckRecommendUserDataString({
      masterData: {
        ...masterData,
        areaItems: [{ id: 56, areaId: 27 }],
        areaItemLevels,
      },
      userData: { userCards: [], userAreas: [] },
      areaItemLevel: 20,
      areaItemLevelOverrides: [{ areaItemId: 56, level: 12 }],
    })

    expect(JSON.parse(prepared.userDataString).userAreas).toEqual([{
      areaId: 27,
      actionSets: [],
      areaItems: [{ areaItemId: 56, level: 12 }],
      userAreaStatus: { areaId: 27, status: "released" },
    }])
    expect(areaItemLevels).toEqual(originalLevels)
  })

  it("overrides existing area item levels exactly instead of only raising them", () => {
    const prepared = createPreparedDeckRecommendUserDataString({
      masterData,
      userData: {
        userCards: [],
        userAreas: [
          {
            areaId: 10,
            areaItems: [
              { areaItemId: 1, level: 15 },
            ],
          },
          {
            areaId: 11,
            areaItems: [
              { areaItemId: 2, level: 20 },
            ],
          },
        ],
      },
      areaItemLevel: 5,
    })

    const userData = JSON.parse(prepared.userDataString) as {
      userAreas: Array<{
        areaId: number
        actionSets?: Array<{ id: number; status: string }>
        areaItems: Array<{ areaItemId: number; level: number }>
        userAreaStatus?: { areaId: number; status: string }
      }>
    }

    expect(userData.userAreas).toEqual([
      {
        areaId: 10,
        areaItems: [{ areaItemId: 1, level: 5 }],
      },
      {
        areaId: 11,
        areaItems: [{ areaItemId: 2, level: 5 }],
      },
      {
        areaId: 12,
        actionSets: [],
        areaItems: [{ areaItemId: 3, level: 5 }],
        userAreaStatus: { areaId: 12, status: "released" },
      },
    ])
  })

  it("applies per-area-item overrides after the shared area item level", () => {
    const prepared = createPreparedDeckRecommendUserDataString({
      masterData,
      userData: {
        userCards: [],
        userAreas: [
          {
            areaId: 10,
            areaItems: [
              { areaItemId: 1, level: 15 },
            ],
          },
          {
            areaId: 11,
            areaItems: [
              { areaItemId: 2, level: 20 },
            ],
          },
        ],
      },
      areaItemLevel: 20,
      areaItemLevelOverrides: [
        { areaItemId: 1, level: 3 },
        { areaItemId: 3, level: 99 },
      ],
    })

    const userData = JSON.parse(prepared.userDataString) as {
      userAreas: Array<{
        areaId: number
        actionSets?: Array<{ id: number; status: string }>
        areaItems: Array<{ areaItemId: number; level: number }>
        userAreaStatus?: { areaId: number; status: string }
      }>
    }

    expect(userData.userAreas).toEqual([
      {
        areaId: 10,
        areaItems: [{ areaItemId: 1, level: 3 }],
      },
      {
        areaId: 11,
        areaItems: [{ areaItemId: 2, level: 20 }],
      },
      {
        areaId: 12,
        actionSets: [],
        areaItems: [{ areaItemId: 3, level: 10 }],
        userAreaStatus: { areaId: 12, status: "released" },
      },
    ])
  })
})
