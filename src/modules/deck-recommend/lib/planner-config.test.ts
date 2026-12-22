import { describe, expect, it } from "bun:test"
import { resolvePlannerDeckConfig } from "./planner-config"
import { buildDeckRecommendOptions } from "./recommend-options"
import { resolveDeckRunSettings, type DeckRunSettings } from "./run-settings"
import { resolveInitialDeckForm, resolveStoredDeckRecommendSavedConfig } from "./saved-config"

const OWN = { ownAccount: true }

function planner(config: Record<string, unknown>, account = OWN) {
  return resolvePlannerDeckConfig(resolveStoredDeckRecommendSavedConfig({ version: 2, config }), account)
}

/** The engine options of an event run with these settings, on either page. */
function engineOptions(settings: DeckRunSettings) {
  return buildDeckRecommendOptions({
    ...settings,
    region: "jp", mode: "event", target: "score", liveType: "multi", algorithm: "xbb",
    musicId: "226", musicDifficulty: "hard", eventId: "187", characterId: null,
    currentDeckCards: [1, 2, 3, 4, 5], userData: "{}",
  })
}

describe("the saved deck form in the planner", () => {
  it("is the same run as on the deck page", () => {
    for (const specificSkillOrderInput of ["12345", "1,2,3,4,5", "5 4 3 2 1", "2-1-3-4-5"]) {
      for (const useCurrentDeck of [false, true]) {
        const config = {
          skillOrderStrategy: "specific", specificSkillOrderInput, useCurrentDeck,
          multiLiveTeammatePowerInput: "250000.4", multiLiveTeammateScoreUpInput: "1001", multiLiveScoreUpLowerBoundInput: "120.5",
          fixedCardIds: [10, "20", 10], fixedCharacterIds: [3], excludedCardIds: [30], keepAfterTrainingState: true, supportMasterMax: true,
          trainingConfig: [{ rarity: "rarity_4", maxSkillLevel: true }],
        }
        const deckPage = resolveDeckRunSettings(
          resolveInitialDeckForm(resolveStoredDeckRecommendSavedConfig({ version: 2, config }), {}),
          { mode: "event", liveType: "multi", ...OWN },
        )
        const options = engineOptions(planner(config).settings)
        expect(options).toEqual(engineOptions(deckPage))
        expect(new Set(options.specific_skill_order)).toEqual(new Set([0, 1, 2, 3, 4]))
        expect(options.multi_live_teammate_power).toBe(250000)
        expect(options.multi_live_teammate_score_up).toBeUndefined()
      }
    }
    expect(planner({ skillOrderStrategy: "specific", specificSkillOrderInput: "5 4 3 2 1" }).settings.specificSkillOrder).toEqual([4, 3, 2, 1, 0])
  })

  it("scores the current team of an own account and lets nothing else choose cards then", () => {
    const config = { useCurrentDeck: true, fixedCardIds: [10], fixedCharacterIds: [3], excludedCardIds: [30] }
    expect(planner(config).settings).toMatchObject({ useCurrentDeck: true, fixedCards: [], fixedCharacters: [], excludedCards: [] })
    // The live profile of a shared account cannot be read.
    expect(planner(config, { ownAccount: false }).settings)
      .toMatchObject({ useCurrentDeck: false, fixedCards: [10], fixedCharacters: [3], excludedCards: [30] })
  })

  it("does not force the cards of a challenge deck into an event team", () => {
    expect(planner({ recommendMode: "challenge", fixedCardIds: [101, 102] }).settings.fixedCards).toEqual([])
    expect(planner({ recommendMode: "max", fixedCardIds: [101, 102] }).settings.fixedCards).toEqual([101, 102])
  })

  it("takes the filled-in overrides and the song, or the planner's own song", () => {
    const { settings, musicId, difficulty } = planner({
      characterRankInput: "80",
      characterRankOverrideInputs: { 1: "100", 2: "", x: "50" },
      areaItemLevelOverrideInputs: { 7: "15" },
      selectedMusicId: "104", selectedDifficulty: "expert",
    })
    expect(settings.characterRank).toBe(80)
    expect(settings.characterRankOverrides).toEqual([{ characterId: 1, rank: 100 }])
    expect(settings.areaItemLevelOverrides).toEqual([{ areaItemId: 7, level: 15 }])
    expect([musicId, difficulty]).toEqual(["104", "expert"])
    expect(resolvePlannerDeckConfig({}, OWN)).toMatchObject({ musicId: "226", difficulty: "hard", settings: { skillOrderStrategy: "average", fixedCards: [] } })
  })
})
