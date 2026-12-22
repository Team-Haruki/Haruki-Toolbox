import { describe, expect, it } from "bun:test"
import {
  isDeckRecommendMode,
  isDeckRecommendSimulatedEventUnit,
  normalizeDeckRecommendSavedConfig,
  normalizePersistedAlgorithms,
  resolveInitialAlgorithmSelectionIsManual,
  resolveStoredDeckRecommendPreferences,
  resolveStoredDeckRecommendSavedConfig,
} from "./saved-config"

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

describe("normalizeDeckRecommendSavedConfig", () => {
  it("preserves memory-event simulation and its unit when restoring a config", () => {
    expect(normalizeDeckRecommendSavedConfig({
      eventSimulationEnabled: true, simulatedEventMode: "memory_event", simulatedEventUnit: "street",
    })).toMatchObject({
      eventSimulationEnabled: true, simulatedEventMode: "memory_event", simulatedEventUnit: "street",
    })
  })

  it("keeps valid fields and drops unknown values", () => {
    const config = normalizeDeckRecommendSavedConfig({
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
    const config = normalizeDeckRecommendSavedConfig({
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

describe("algorithm selection", () => {
  it("resolves manual selection from saved config first, then preferences", () => {
    expect(resolveInitialAlgorithmSelectionIsManual({ algorithmSelectionMode: "manual" }, {})).toBe(true)
    expect(resolveInitialAlgorithmSelectionIsManual({ algorithmSelectionMode: "auto" }, { algorithms: ["dfs"] })).toBe(false)
    expect(resolveInitialAlgorithmSelectionIsManual({ selectedAlgorithms: ["dfs"] }, {})).toBe(true)
    expect(resolveInitialAlgorithmSelectionIsManual({}, { algorithms: ["dfs"] })).toBe(true)
    expect(resolveInitialAlgorithmSelectionIsManual({}, {})).toBe(false)
  })

  it("filters persisted algorithms to the known set in canonical order", () => {
    expect(normalizePersistedAlgorithms(["rl", "dfs_ga", "nope", "xbb"])).toEqual(["xbb", "dfs_ga", "rl"])
    expect(normalizePersistedAlgorithms("junk")).toBeUndefined()
  })
})

describe("stored selections from before XBB", () => {
  it("drops the algorithms of older preferences and keeps a v3 execution mode", () => {
    expect(resolveStoredDeckRecommendPreferences({
      version: 3, algorithms: ["dfs_ga", "ga"], algorithmsAuto: false, executionMode: "sequential",
    })).toEqual({ executionMode: "sequential" })
    expect(resolveStoredDeckRecommendPreferences({
      version: 2, algorithms: ["dfs"], executionMode: "sequential",
    })).toEqual({ executionMode: undefined })
    expect(resolveStoredDeckRecommendPreferences({ algorithms: ["dfs_ga", "ga", "rl"] })).toEqual({ executionMode: undefined })
  })

  it("keeps a selection made in the current preferences version", () => {
    expect(resolveStoredDeckRecommendPreferences({
      version: 4, algorithms: ["ga", "xbb"], algorithmsAuto: false, executionMode: "parallel",
    })).toEqual({ algorithms: ["xbb", "ga"], executionMode: "parallel" })
    expect(resolveStoredDeckRecommendPreferences({
      version: 4, algorithms: ["xbb"], algorithmsAuto: true, executionMode: "parallel",
    })).toEqual({ algorithms: undefined, executionMode: "parallel" })
    expect(resolveStoredDeckRecommendPreferences({ version: 4, algorithms: [], algorithmsAuto: false }).algorithms).toBeUndefined()
  })

  it("drops only the algorithm selection of a v1 saved config", () => {
    const config = resolveStoredDeckRecommendSavedConfig({
      version: 1,
      config: { recommendMode: "challenge", selectedAlgorithms: ["dfs_ga", "ga"], algorithmSelectionMode: "manual", executionMode: "sequential" },
    })
    expect(config.recommendMode).toBe("challenge")
    expect(config.executionMode).toBe("sequential")
    expect(config.selectedAlgorithms).toBeUndefined()
    expect(config.algorithmSelectionMode).toBeUndefined()
  })

  it("keeps the selection of a v2 saved config and rejects unknown envelopes", () => {
    expect(resolveStoredDeckRecommendSavedConfig({
      version: 2, config: { selectedAlgorithms: ["xbb", "dfs"], algorithmSelectionMode: "manual" },
    })).toMatchObject({ selectedAlgorithms: ["xbb", "dfs"], algorithmSelectionMode: "manual" })
    expect(resolveStoredDeckRecommendSavedConfig({ version: 3, config: { recommendMode: "max" } })).toEqual({})
    expect(resolveStoredDeckRecommendSavedConfig({ version: 2 })).toEqual({})
    expect(resolveStoredDeckRecommendSavedConfig("junk")).toEqual({})
  })
})
