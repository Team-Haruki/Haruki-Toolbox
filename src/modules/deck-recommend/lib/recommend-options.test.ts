import { describe, expect, it } from "bun:test"
import {
  buildDeckRecommendOptions,
  parseDeckBonusTargetsInput,
  parseDeckCustomBonusCharacterIdsInput,
  parseDeckCustomBonusSupportUnitsInput,
  parseDeckIntegerListInput,
  parseDeckSkillOrderInput,
  resolveCurrentDeckCards,
  resolveCurrentDeckWithProfile,
  resolveWasmLiveType,
} from "./recommend-options"
import { createDefaultCardTrainingConfig } from "./training-config"

describe("deck recommend wasm option helpers", () => {
  it("maps challenge auto live type to challenge_auto and other challenge types to challenge", () => {
    expect(resolveWasmLiveType("challenge", "auto")).toBe("challenge_auto")
    expect(resolveWasmLiveType("challenge", "multi")).toBe("challenge")
  })

  it("forces mysekai mode to mysekai live type", () => {
    expect(resolveWasmLiveType("mysekai", "multi")).toBe("mysekai")
  })

  it("forces bonus mode to solo live type", () => {
    expect(resolveWasmLiveType("bonus", "multi")).toBe("solo")
  })

  it("builds wasm recommend options from form state", () => {
    const options = buildDeckRecommendOptions({
      region: "jp",
      mode: "event",
      liveType: "multi",
      algorithm: "dfs_ga",
      musicId: "1",
      musicDifficulty: "master",
      eventId: "205",
      characterId: null,
      trainingConfig: createDefaultCardTrainingConfig(),
      userData: { userCards: [] },
    })

    expect(options.region).toBe("jp")
    expect(options.live_type).toBe("multi")
    expect(options.target).toBe("score")
    expect(options.algorithm).toBe("dfs_ga")
    expect(options.event_id).toBe(205)
    expect(options.multi_live_teammate_power).toBeUndefined()
    expect(options.multi_live_teammate_score_up).toBeUndefined()
    expect(options.rarity_1_config?.master_max).toBe(true)
    expect(options.rarity_4_config?.skill_max).toBe(false)
  })

  it("passes explicit recommendation targets", () => {
    expect(buildDeckRecommendOptions({
      region: "jp",
      mode: "event",
      target: "power",
      liveType: "multi",
      algorithm: "dfs_ga",
      musicId: "1",
      musicDifficulty: "master",
      eventId: "205",
      characterId: null,
      trainingConfig: createDefaultCardTrainingConfig(),
      userData: { userCards: [] },
    }).target).toBe("power")

    const eventBonusOptions = buildDeckRecommendOptions({
      region: "jp",
      mode: "event",
      target: "bonus",
      liveType: "multi",
      algorithm: "dfs_ga",
      musicId: "1",
      musicDifficulty: "master",
      eventId: "205",
      characterId: null,
      trainingConfig: createDefaultCardTrainingConfig(),
      userData: { userCards: [] },
    })
    expect(eventBonusOptions.target).toBe("bonus")
    expect(eventBonusOptions.target_bonus_list).toBeUndefined()

    expect(buildDeckRecommendOptions({
      region: "jp",
      mode: "challenge",
      target: "bonus",
      liveType: "multi",
      algorithm: "dfs_ga",
      musicId: "1",
      musicDifficulty: "master",
      eventId: "205",
      characterId: "1",
      trainingConfig: createDefaultCardTrainingConfig(),
      userData: { userCards: [] },
    }).target).toBe("score")
  })

  it("passes pre-serialized user data through user_data_str", () => {
    const userData = JSON.stringify({ userCards: [] })
    const options = buildDeckRecommendOptions({
      region: "jp",
      mode: "event",
      liveType: "multi",
      algorithm: "dfs_ga",
      musicId: "1",
      musicDifficulty: "master",
      eventId: "205",
      characterId: null,
      trainingConfig: createDefaultCardTrainingConfig(),
      userData,
    })

    expect(options.user_data).toBeUndefined()
    expect(options.user_data_str).toBe(userData)
  })

  it("passes optional multi-live and deck constraint options", () => {
    const options = buildDeckRecommendOptions({
      region: "jp",
      mode: "event",
      liveType: "multi",
      algorithm: "dfs_ga",
      musicId: "74",
      musicDifficulty: "expert",
      eventId: "205",
      characterId: null,
      multiLiveTeammatePower: 370000,
      multiLiveTeammateScoreUp: 210,
      multiLiveScoreUpLowerBound: 200,
      fixedCards: [101, 102, 101],
      fixedCharacters: [1, 2, 1],
      excludedCards: [201, 202, 201],
      skillOrderStrategy: "max",
      skillReferenceStrategy: "min",
      keepAfterTrainingState: true,
      supportMasterMax: true,
      supportSkillMax: true,
      trainingConfig: createDefaultCardTrainingConfig(),
      userData: { userCards: [] },
    })

    expect(options.multi_live_teammate_power).toBe(370000)
    expect(options.multi_live_teammate_score_up).toBe(210)
    expect(options.multi_live_score_up_lower_bound).toBe(200)
    expect(options.fixed_cards).toEqual([101, 102])
    expect(options.fixed_characters).toEqual([1, 2])
    expect(options.single_card_configs).toEqual([
      { card_id: 201, disable: true },
      { card_id: 202, disable: true },
    ])
    expect(options.skill_order_choose_strategy).toBe("max")
    expect(options.skill_reference_choose_strategy).toBe("min")
    expect(options.keep_after_training_state).toBe(true)
    expect(options.support_master_max).toBe(true)
    expect(options.support_skill_max).toBe(true)
  })

  it("uses current deck cards as fixed cards and disables leader skill override", () => {
    const options = buildDeckRecommendOptions({
      region: "jp",
      mode: "event",
      liveType: "multi",
      algorithm: "dfs_ga",
      musicId: "74",
      musicDifficulty: "expert",
      eventId: "205",
      characterId: null,
      fixedCards: [101, 102],
      currentDeckCards: [501, 502, 503, 504, 505],
      useCurrentDeck: true,
      fixedCharacters: [1, 2],
      trainingConfig: createDefaultCardTrainingConfig(),
      userData: { userCards: [] },
    })

    expect(options.fixed_cards).toEqual([501, 502, 503, 504, 505])
    expect(options.fixed_characters).toBeUndefined()
    expect(options.best_skill_as_leader).toBe(false)
  })

  it("passes specific skill order only with specific strategy", () => {
    const options = buildDeckRecommendOptions({
      region: "jp",
      mode: "event",
      liveType: "multi",
      algorithm: "dfs_ga",
      musicId: "74",
      musicDifficulty: "expert",
      eventId: "205",
      characterId: null,
      skillOrderStrategy: "specific",
      specificSkillOrder: [0, 4, 1, 2, 3],
      trainingConfig: createDefaultCardTrainingConfig(),
      userData: { userCards: [] },
    })

    expect(options.skill_order_choose_strategy).toBe("specific")
    expect(options.specific_skill_order).toEqual([0, 4, 1, 2, 3])
  })

  it("requires a complete skill order for specific strategy", () => {
    expect(() => buildDeckRecommendOptions({
      region: "jp",
      mode: "event",
      liveType: "multi",
      algorithm: "dfs_ga",
      musicId: "74",
      musicDifficulty: "expert",
      eventId: "205",
      characterId: null,
      skillOrderStrategy: "specific",
      specificSkillOrder: [0, 1, 2],
      trainingConfig: createDefaultCardTrainingConfig(),
      userData: { userCards: [] },
    })).toThrow("specific_skill_order")
  })

  it("passes world bloom character id for event-like modes", () => {
    const options = buildDeckRecommendOptions({
      region: "jp",
      mode: "event",
      liveType: "solo",
      algorithm: "ga",
      musicId: "1",
      musicDifficulty: "expert",
      eventId: "112",
      characterId: "18",
      trainingConfig: createDefaultCardTrainingConfig(),
      userData: { userCards: [] },
    })

    expect(options.world_bloom_character_id).toBe(18)
  })

  it("passes forced leader character id for final world bloom events", () => {
    const options = buildDeckRecommendOptions({
      region: "jp",
      mode: "event",
      liveType: "solo",
      algorithm: "ga",
      musicId: "1",
      musicDifficulty: "expert",
      eventId: "180",
      characterId: null,
      forcedLeaderCharacterId: "18",
      trainingConfig: createDefaultCardTrainingConfig(),
      userData: { userCards: [] },
    })

    expect(options.world_bloom_character_id).toBeUndefined()
    expect(options.forcedLeaderCharacterId).toBe(18)
  })

  it("omits world bloom character ids when no character is selected", () => {
    const options = buildDeckRecommendOptions({
      region: "jp",
      mode: "event",
      liveType: "solo",
      algorithm: "ga",
      musicId: "1",
      musicDifficulty: "expert",
      eventId: "180",
      characterId: null,
      trainingConfig: createDefaultCardTrainingConfig(),
      userData: { userCards: [] },
    })

    expect(options.world_bloom_character_id).toBeUndefined()
    expect(options.forcedLeaderCharacterId).toBeUndefined()
  })

  it("builds simulated unit-attr event options without forwarding event id", () => {
    const options = buildDeckRecommendOptions({
      region: "jp",
      mode: "event",
      liveType: "multi",
      algorithm: "ga",
      musicId: "74",
      musicDifficulty: "expert",
      eventId: "205",
      characterId: null,
      eventSimulation: {
        enabled: true,
        eventType: "cheerful_carnival",
        attr: "cool",
        unit: "idol",
        worldBloomTurn: null,
        worldBloomCharacterId: null,
        worldBloomCharacterUnit: null,
      },
      trainingConfig: createDefaultCardTrainingConfig(),
      userData: { userCards: [] },
    })

    expect(options.event_id).toBeUndefined()
    expect(options.event_type).toBe("cheerful_carnival")
    expect(options.event_attr).toBe("cool")
    expect(options.event_unit).toBe("idol")
  })

  it("uses the official event when memory simulation is switched off", () => {
    for (const mode of ["event", "bonus", "mysekai"] as const) {
      const options = buildDeckRecommendOptions({
        region: "jp", mode, liveType: "multi", algorithm: "ga",
        musicId: "74", musicDifficulty: "expert", eventId: "221", characterId: null,
        targetBonuses: [350],
        eventSimulation: {
          enabled: false, memoryEventUnit: "light_sound", eventType: "marathon",
          attr: null, unit: null, worldBloomTurn: null,
          worldBloomCharacterId: null, worldBloomCharacterUnit: null,
        },
        trainingConfig: createDefaultCardTrainingConfig(), userData: { userCards: [] },
      })
      expect(options.event_id).toBe(221)
      expect(options.event_me_unit).toBeUndefined()
      expect(options.event_unit).toBeUndefined()
      expect(options.event_attr).toBeUndefined()
    }
  })

  it("uses memory-event rules for every unit and event-based mode without stale selectors", () => {
    for (const mode of ["event", "bonus", "mysekai"] as const) {
      for (const unit of ["light_sound", "idol", "street", "theme_park", "school_refusal", "piapro"] as const) {
        const options = buildDeckRecommendOptions({
          region: "jp", mode, liveType: "multi", algorithm: "ga",
          musicId: "74", musicDifficulty: "expert", eventId: "205", characterId: "13",
          targetBonuses: [350],
          customBonusAttr: "cool", customBonusCharacterIds: [13], filterOtherUnit: true,
          eventSimulation: {
            enabled: true, memoryEventUnit: unit, eventType: "marathon",
            attr: "cool", unit: "idol", worldBloomTurn: 3,
            worldBloomCharacterId: "13", worldBloomCharacterUnit: "theme_park",
          },
          trainingConfig: createDefaultCardTrainingConfig(), userData: { userCards: [] },
        })
        expect(options.event_me_unit).toBe(unit)
        for (const key of ["event_id", "event_type", "event_attr", "event_unit", "world_bloom_event_turn", "world_bloom_character_id", "custom_bonus_character_ids", "custom_bonus_attr", "filter_other_unit"] as const) {
          expect(options[key]).toBeUndefined()
        }
      }
    }
  })

  it("builds simulated world bloom options", () => {
    const options = buildDeckRecommendOptions({
      region: "jp",
      mode: "event",
      liveType: "multi",
      algorithm: "ga",
      musicId: "74",
      musicDifficulty: "expert",
      eventId: "205",
      characterId: null,
      eventSimulation: {
        enabled: true,
        eventType: "marathon",
        attr: null,
        unit: null,
        worldBloomTurn: 2,
        worldBloomCharacterId: "13",
        worldBloomCharacterUnit: "theme_park",
      },
      trainingConfig: createDefaultCardTrainingConfig(),
      userData: { userCards: [] },
    })

    expect(options.event_id).toBeUndefined()
    expect(options.event_type).toBe("world_bloom")
    expect(options.world_bloom_event_turn).toBe(2)
    expect(options.world_bloom_character_id).toBe(13)
    expect(options.event_unit).toBe("theme_park")
  })

  it("requires unit for simulated world bloom turn 1 or 2", () => {
    expect(() => buildDeckRecommendOptions({
      region: "jp",
      mode: "event",
      liveType: "multi",
      algorithm: "ga",
      musicId: "74",
      musicDifficulty: "expert",
      eventId: null,
      characterId: null,
      eventSimulation: {
        enabled: true,
        eventType: "marathon",
        attr: null,
        unit: null,
        worldBloomTurn: 1,
        worldBloomCharacterId: "13",
        worldBloomCharacterUnit: null,
      },
      trainingConfig: createDefaultCardTrainingConfig(),
      userData: { userCards: [] },
    })).toThrow("event_unit is required")
  })

  it("rejects unsupported simulated world bloom turns", () => {
    expect(() => buildDeckRecommendOptions({
      region: "jp",
      mode: "event",
      liveType: "multi",
      algorithm: "ga",
      musicId: "74",
      musicDifficulty: "expert",
      eventId: null,
      characterId: null,
      eventSimulation: {
        enabled: true,
        eventType: "marathon",
        attr: null,
        unit: null,
        worldBloomTurn: 4,
        worldBloomCharacterId: "13",
        worldBloomCharacterUnit: "theme_park",
      },
      trainingConfig: createDefaultCardTrainingConfig(),
      userData: { userCards: [] },
    })).toThrow("world_bloom_event_turn")
  })

  it("builds bonus target options with dfs exact search", () => {
    const options = buildDeckRecommendOptions({
      region: "jp",
      mode: "bonus",
      liveType: "multi",
      algorithm: "ga",
      musicId: "74",
      musicDifficulty: "expert",
      eventId: "205",
      characterId: null,
      targetBonuses: [120, 130, 120],
      customBonusAttr: "cool",
      customBonusCharacterIds: [1, 21, 1],
      customBonusCharacterSupportUnits: {
        "21": "light_sound",
        "22": "idol",
      },
      filterOtherUnit: true,
      trainingConfig: createDefaultCardTrainingConfig(),
      userData: { userCards: [] },
    })

    expect(options.target).toBe("bonus")
    expect(options.live_type).toBe("solo")
    expect(options.algorithm).toBe("dfs")
    expect(options.target_bonus_list).toEqual([120, 130])
    expect(options.custom_bonus_attr).toBeUndefined()
    expect(options.custom_bonus_character_ids).toBeUndefined()
    expect(options.custom_bonus_character_support_units).toBeUndefined()
    expect(options.filter_other_unit).toBeUndefined()
  })

  it("builds custom bonus simulated event options", () => {
    const options = buildDeckRecommendOptions({
      region: "jp",
      mode: "event",
      liveType: "multi",
      algorithm: "ga",
      musicId: "74",
      musicDifficulty: "expert",
      eventId: "205",
      characterId: null,
      eventSimulation: {
        enabled: true,
        eventType: "marathon",
        attr: null,
        unit: null,
        worldBloomTurn: null,
        worldBloomCharacterId: null,
        worldBloomCharacterUnit: null,
      },
      customBonusAttr: "cool",
      customBonusCharacterIds: [1, 21, 1],
      customBonusCharacterSupportUnits: {
        "21": "light_sound",
        "22": "idol",
      },
      filterOtherUnit: true,
      trainingConfig: createDefaultCardTrainingConfig(),
      userData: { userCards: [] },
    })

    expect(options.event_id).toBeUndefined()
    expect(options.event_type).toBe("marathon")
    expect(options.event_attr).toBeUndefined()
    expect(options.event_unit).toBeUndefined()
    expect(options.custom_bonus_attr).toBe("cool")
    expect(options.custom_bonus_character_ids).toEqual([1, 21])
    expect(options.custom_bonus_character_support_units).toEqual({ "21": "light_sound" })
    expect(options.filter_other_unit).toBe(true)
  })

  it("parses bonus target input with common separators", () => {
    expect(parseDeckBonusTargetsInput("100 120,130，140% 100").targets).toEqual([100, 120, 130, 140])
    expect(parseDeckBonusTargetsInput("100 nope").invalidTokens).toEqual(["nope"])
  })

  it("refuses a bonus target above the engine's limit", () => {
    expect(parseDeckBonusTargetsInput("100000 100001")).toEqual({ targets: [100000], invalidTokens: ["100001"] })
  })

  it("sends teammate values as integers in the engine's range, or not at all", () => {
    const build = (multiLiveTeammatePower: number, multiLiveTeammateScoreUp: number) => buildDeckRecommendOptions({
      region: "jp", mode: "event", liveType: "multi", algorithm: "xbb", musicId: "74", musicDifficulty: "expert",
      eventId: "205", characterId: null, multiLiveTeammatePower, multiLiveTeammateScoreUp,
      multiLiveScoreUpLowerBound: 200.5, trainingConfig: createDefaultCardTrainingConfig(), userData: { userCards: [] },
    })
    const rounded = build(250000.4, 212.5)
    expect(rounded.algorithm).toBe("xbb")
    expect(rounded.multi_live_teammate_power).toBe(250000)
    expect(rounded.multi_live_teammate_score_up).toBe(213)
    expect(rounded.multi_live_score_up_lower_bound).toBe(200.5)
    const outOfRange = build(10_000_001, -1)
    expect(outOfRange.multi_live_teammate_power).toBeUndefined()
    expect(outOfRange.multi_live_teammate_score_up).toBeUndefined()
  })

  it("parses integer list input with dedupe and invalid token tracking", () => {
    expect(parseDeckIntegerListInput("101 102,103，101、104").values).toEqual([101, 102, 103, 104])
    expect(parseDeckIntegerListInput("101 nope 102.5").invalidTokens).toEqual(["nope", "102.5"])
  })

  it("parses custom bonus character and support unit inputs", () => {
    expect(parseDeckCustomBonusCharacterIdsInput("1 21 21 26").values).toEqual([1, 21, 26])
    expect(parseDeckCustomBonusCharacterIdsInput("0 27 nope").invalidTokens).toEqual(["0", "27", "nope"])
    expect(parseDeckCustomBonusSupportUnitsInput("21:light_sound 25=school_refusal")).toEqual({
      values: {
        "21": "light_sound",
        "25": "school_refusal",
      },
      invalidTokens: [],
    })
    expect(parseDeckCustomBonusSupportUnitsInput("1:idol 21:piapro 22:nope").invalidTokens).toEqual([
      "1:idol",
      "21:piapro",
      "22:nope",
    ])
  })

  it("parses specific skill order input as zero-based order", () => {
    expect(parseDeckSkillOrderInput("12345").values).toEqual([0, 1, 2, 3, 4])
    expect(parseDeckSkillOrderInput("1,5,2,3,4").values).toEqual([0, 4, 1, 2, 3])
    expect(parseDeckSkillOrderInput("11234").invalidTokens).toEqual(["11234"])
    expect(parseDeckSkillOrderInput("1 1 2 3 4 5").invalidTokens).toEqual(["1 1 2 3 4 5"])
  })

  it("resolves current deck cards with leader first", () => {
    const cards = resolveCurrentDeckCards({
      userGamedata: { deck: 7 },
      userDecks: [
        { deckId: 6, leader: 101, member1: 101, member2: 102, member3: 103, member4: 104, member5: 105 },
        { deckId: 7, leader: 205, member1: 201, member2: 202, member3: 203, member4: 204, member5: 205 },
      ],
    })

    expect(cards).toEqual([205, 201, 202, 203, 204])
  })

  it("resolves current deck cards from profile user deck", () => {
    const cards = resolveCurrentDeckCards({
      userDeck: {
        deckId: 99,
        leader: 1005,
        member1: 1001,
        member2: 1002,
        member3: 1003,
        member4: 1004,
        member5: 1005,
      },
    })

    expect(cards).toEqual([1005, 1001, 1002, 1003, 1004])
  })

  it("prefers the live team and says when it used the uploaded one", () => {
    const suiteData = {
      userGamedata: { deck: 1 },
      userDecks: [
        { deckId: 1, leader: 201, member1: 201, member2: 202, member3: 203, member4: 204, member5: 205 },
      ],
    }

    expect(resolveCurrentDeckWithProfile(suiteData, {
      userDeck: {
        leader: 105,
        member1: 101,
        member2: 102,
        member3: 103,
        member4: 104,
        member5: 105,
      },
    })).toEqual({ cards: [105, 101, 102, 103, 104], source: "live" })

    expect(resolveCurrentDeckWithProfile(suiteData, null)).toEqual({ cards: [201, 202, 203, 204, 205], source: "uploaded" })
  })

  it("does not blame the live team when it could not be read", () => {
    expect(() => resolveCurrentDeckWithProfile({}, null)).toThrow("uploaded deck requires 5 cards")
    expect(() => resolveCurrentDeckWithProfile({}, { userDeck: { leader: 1, member1: 1 } })).toThrow("current deck requires 5 cards")
  })
})

describe("challenge mode character", () => {
  const base = {
    region: "jp" as const,
    mode: "challenge" as const,
    liveType: "multi" as const,
    algorithm: "dfs" as const,
    musicId: "1",
    musicDifficulty: "master",
    eventId: null,
    trainingConfig: createDefaultCardTrainingConfig(),
    userData: { userCards: [] },
  }

  it("falls back to a stray forced leader so the engine always gets the challenge character", () => {
    const options = buildDeckRecommendOptions({ ...base, characterId: null, forcedLeaderCharacterId: "7" })
    expect(options.challenge_live_character_id).toBe(7)
    expect(options.forcedLeaderCharacterId).toBeUndefined()
  })

  it("prefers the selected character over a forced leader", () => {
    const options = buildDeckRecommendOptions({ ...base, characterId: "3", forcedLeaderCharacterId: "7" })
    expect(options.challenge_live_character_id).toBe(3)
  })
})
