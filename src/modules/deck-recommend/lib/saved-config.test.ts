import { describe, expect, it } from "bun:test"
import {
  resolveInitialAlgorithmSelectionIsManual,
  resolveInitialDeckForm,
  resolveStoredDeckRecommendPreferences,
  resolveStoredDeckRecommendSavedConfig,
} from "./saved-config"

describe("algorithm selection", () => {
  it("resolves manual selection from saved config first, then preferences", () => {
    expect(resolveInitialAlgorithmSelectionIsManual({ algorithmSelectionMode: "manual" }, {})).toBe(true)
    expect(resolveInitialAlgorithmSelectionIsManual({ algorithmSelectionMode: "auto" }, { algorithms: ["dfs"] })).toBe(false)
    expect(resolveInitialAlgorithmSelectionIsManual({ selectedAlgorithms: ["dfs"] }, {})).toBe(true)
    expect(resolveInitialAlgorithmSelectionIsManual({}, { algorithms: ["dfs"] })).toBe(true)
    expect(resolveInitialAlgorithmSelectionIsManual({}, {})).toBe(false)
  })

  it("opens with a selection that names an algorithm and with the default otherwise", () => {
    expect(resolveInitialDeckForm({ selectedAlgorithms: ["dfs"], algorithmSelectionMode: "manual" }, {}))
      .toMatchObject({ selectedAlgorithms: ["dfs"], algorithmSelectionMode: "manual", executionMode: "parallel" })
    expect(resolveInitialDeckForm({}, { algorithms: ["ga"], executionMode: "sequential" }))
      .toMatchObject({ selectedAlgorithms: ["ga"], algorithmSelectionMode: "manual", executionMode: "sequential" })
    for (const saved of [{}, { selectedAlgorithms: [] }, { selectedAlgorithms: ["ga" as const], algorithmSelectionMode: "auto" as const }]) {
      expect(resolveInitialDeckForm(saved, {})).toMatchObject({ selectedAlgorithms: ["xbb"], algorithmSelectionMode: "auto" })
    }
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
