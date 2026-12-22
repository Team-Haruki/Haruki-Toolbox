import { createDefaultDeckForm } from "./form-fields"
import { resolveDeckRunSettings, type DeckRunSettings } from "./run-settings"
import type { DeckRecommendSavedConfig } from "./saved-config"

/** Song the planner searches with when the form saved on the deck page names none. */
const FALLBACK_REFERENCE_MUSIC_ID = "226"
const FALLBACK_REFERENCE_DIFFICULTY = "hard"

export type PlannerDeckConfig = {
  settings: DeckRunSettings
  /** The chart the team is searched for; the brush's song comes from the ranking. */
  musicId: string
  difficulty: string
}

/**
 * The form saved on the deck page as the planner's event team takes it, so
 * players tune the details there and not in a second panel. `{}` is the
 * untouched form.
 */
export function resolvePlannerDeckConfig(
  saved: DeckRecommendSavedConfig,
  account: { ownAccount: boolean },
): PlannerDeckConfig {
  const form = { ...createDefaultDeckForm(), ...saved }
  return {
    settings: resolveDeckRunSettings({
      ...form,
      // The cards fixed for a challenge live are all one character's; an event team holds one of those.
      fixedCardIds: form.recommendMode === "challenge" ? [] : form.fixedCardIds,
    }, { mode: "event", liveType: "multi", ...account }),
    musicId: saved.selectedMusicId || FALLBACK_REFERENCE_MUSIC_ID,
    difficulty: saved.selectedDifficulty || FALLBACK_REFERENCE_DIFFICULTY,
  }
}
