import { describe, expect, it } from "bun:test"
import {
  createDeckFormSignature,
  createDefaultDeckForm,
  isDeckRecommendMode,
  isDeckRecommendSimulatedEventUnit,
  normalizePersistedAlgorithms,
  parseStoredDeckForm,
  storeDeckForm,
  type DeckFormValues,
} from "./form-fields"
import { createDefaultCardTrainingConfig } from "./training-config"

/** Every field with something in it, as the deck page of 9.48 wrote it to the browser. */
const STORED_FORM: Record<keyof DeckFormValues, unknown> = {
  selectedAccountKey: "grant:tw:7654321",
  dataRegion: "tw",
  recommendMode: "mysekai",
  recommendTarget: "power",
  liveType: "auto",
  selectedAlgorithms: ["xbb", "ga"],
  algorithmSelectionMode: "manual",
  executionMode: "sequential",
  selectedEventId: "187",
  selectedCharacterId: "21",
  selectedMusicId: "448",
  selectedDifficulty: "append",
  bonusTargetsInput: "250, 300",
  customBonusCharacterIds: [1, 21],
  customBonusSupportUnits: { 21: "street" },
  filterOtherUnit: true,
  eventSimulationEnabled: true,
  simulatedEventMode: "world_bloom",
  simulatedEventAttr: "pure",
  simulatedEventUnit: "custom_bonus_characters",
  simulatedWorldBloomTurn: "3",
  simulatedWorldBloomCharacterId: "26",
  multiLiveTeammatePowerInput: "250000",
  multiLiveTeammateScoreUpInput: "200",
  multiLiveScoreUpLowerBoundInput: "150",
  boostInput: "5",
  areaItemLevelInput: "15",
  areaItemLevelOverrideInputs: { 7: "20" },
  characterRankInput: "60",
  characterRankOverrideInputs: { 1: "100", 21: "88" },
  mysekaiGateLevelInput: "30",
  mysekaiGateLevelOverrideInputs: { 2: "40" },
  mysekaiFixtureBonusRateInput: "0",
  mysekaiFixtureBonusRateOverrideInputs: { 3: "70" },
  resultLimitInput: "10",
  engineTimeoutMsInput: "60000",
  unitFilters: ["street", "piapro"],
  attrFilters: ["cool"],
  characterFilters: [9, 10, 11, 12, 21],
  fixedCardIds: [101, 202],
  useCurrentDeck: true,
  fixedCharacterIds: [9],
  excludedCardIds: [303],
  singleCardOverrides: [{ cardId: 101, disabled: false, level: 60, skillLevel: 4, masterRank: 5, episodeState: "both", canvas: true }],
  skillOrderStrategy: "specific",
  skillReferenceStrategy: "max",
  specificSkillOrderInput: "12345",
  keepAfterTrainingState: true,
  supportMasterMax: true,
  supportSkillMax: true,
  trainingConfig: createDefaultCardTrainingConfig().map((row) => ({ ...row, disabled: row.rarity === "rarity_1", maxSkillLevel: true, mySekaiCanvas: false })),
}

describe("the fields of the deck form", () => {
  it("reads a stored form back unchanged, field by field", () => {
    const defaults = storeDeckForm(createDefaultDeckForm())
    const parsed = { ...createDefaultDeckForm(), ...parseStoredDeckForm(STORED_FORM) }
    expect(Object.keys(defaults)).toEqual(Object.keys(STORED_FORM))
    for (const key of Object.keys(STORED_FORM) as (keyof DeckFormValues)[]) {
      // A field whose sample equals its default would not show that it was read.
      expect([key, defaults[key]]).not.toEqual([key, STORED_FORM[key]])
      expect([key, storeDeckForm(parsed)[key]]).toEqual([key, STORED_FORM[key]])
    }
  })

  it("opens an untouched form the way it always did", () => {
    expect(createDefaultDeckForm()).toMatchObject({
      dataRegion: "jp", recommendMode: "event", recommendTarget: "score", liveType: "multi",
      selectedAlgorithms: ["xbb"], algorithmSelectionMode: "auto", executionMode: "parallel",
      selectedEventId: null, selectedMusicId: "74", selectedDifficulty: "expert", boostInput: "0",
      simulatedEventMode: "marathon", simulatedEventAttr: "cool", simulatedEventUnit: "idol", simulatedWorldBloomTurn: "1",
      skillOrderStrategy: "average", trainingConfig: createDefaultCardTrainingConfig(),
    })
  })

  it("hands out new lists every time, so clearing one form leaves the next one alone", () => {
    createDefaultDeckForm().fixedCardIds.push(1)
    expect(createDefaultDeckForm().fixedCardIds).toEqual([])
  })

  it("keeps the default of a field stored as null", () => {
    expect(parseStoredDeckForm({ selectedMusicId: null, simulatedEventAttr: null, trainingConfig: null })).toEqual({})
  })

  it("drops a result when any field changes but the region select and the auto selection mark", () => {
    const before = createDefaultDeckForm()
    const changed = { ...before, ...parseStoredDeckForm(STORED_FORM) }
    for (const key of Object.keys(before) as (keyof DeckFormValues)[]) {
      const isSame = createDeckFormSignature({ ...before, [key]: changed[key] }) === createDeckFormSignature(before)
      expect([key, isSame]).toEqual([key, key === "dataRegion" || key === "algorithmSelectionMode"])
    }
  })

  it("takes a number the browser parsed for the text it came from", () => {
    const form = createDefaultDeckForm()
    expect(createDeckFormSignature({ ...form, resultLimitInput: 10 })).toBe(createDeckFormSignature({ ...form, resultLimitInput: "10" }))
    expect(storeDeckForm({ ...form, resultLimitInput: 10 }).resultLimitInput).toBe("10")
  })
  it("filters persisted algorithms to the known set in canonical order", () => {
    expect(normalizePersistedAlgorithms(["rl", "dfs_ga", "nope", "xbb"])).toEqual(["xbb", "dfs_ga", "rl"])
    expect(normalizePersistedAlgorithms("junk")).toBeUndefined()
  })
})

describe("validators", () => {
  it("accepts only known modes", () => {
    expect(isDeckRecommendMode("event")).toBe(true)
    expect(isDeckRecommendMode("max")).toBe(true)
    expect(isDeckRecommendMode("max-power")).toBe(false)
  })

  it("accepts units and the custom simulated unit", () => {
    expect(isDeckRecommendSimulatedEventUnit("street")).toBe(true)
    expect(isDeckRecommendSimulatedEventUnit("custom_bonus_characters")).toBe(true)
    expect(isDeckRecommendSimulatedEventUnit("vocaloid")).toBe(false)
  })
})

describe("parseStoredDeckForm", () => {
  it("preserves memory-event simulation and its unit when restoring a config", () => {
    expect(parseStoredDeckForm({
      eventSimulationEnabled: true, simulatedEventMode: "memory_event", simulatedEventUnit: "street",
    })).toMatchObject({
      eventSimulationEnabled: true, simulatedEventMode: "memory_event", simulatedEventUnit: "street",
    })
  })

  it("keeps valid fields and drops unknown values", () => {
    const config = parseStoredDeckForm({
      dataRegion: "jp",
      recommendMode: "challenge",
      recommendTarget: "nonsense",
      liveType: "multi",
      selectedAlgorithms: ["ga", "bogus", "dfs"],
      unitFilters: ["street", "invalid", "street"],
      characterFilters: [1, 1, -2, "3"],
      customBonusSupportUnits: { 21: "light_sound", 22: "piapro", x: "street" },
      filterOtherUnit: true,
      keepAfterTrainingState: "yes",
    })
    expect(config.dataRegion).toBe("jp")
    expect(config.recommendMode).toBe("challenge")
    expect(config.recommendTarget).toBeUndefined()
    expect(config.liveType).toBe("multi")
    expect(config.selectedAlgorithms).toEqual(["dfs", "ga"])
    expect(config.unitFilters).toEqual(["street"])
    expect(config.characterFilters).toEqual([1, 3])
    expect(config.customBonusSupportUnits).toEqual({ "21": "light_sound" })
    expect(config.filterOtherUnit).toBe(true)
    expect(config.keepAfterTrainingState).toBeUndefined()
  })

  it("normalizes single card overrides", () => {
    const config = parseStoredDeckForm({
      singleCardOverrides: [
        { cardId: 12, disabled: false, level: 50, skillLevel: "2", masterRank: null, episodeState: "first", canvas: true },
        { cardId: "not-a-card" },
      ],
    })
    expect(config.singleCardOverrides).toEqual([
      { cardId: 12, disabled: false, level: 50, skillLevel: 2, masterRank: null, episodeState: "first", canvas: true },
    ])
  })
})
