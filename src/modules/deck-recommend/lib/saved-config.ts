import { asRecord } from "@/lib/record-utils"
import { DECK_RECOMMEND_SAVED_CONFIG_STORAGE_KEY } from "@/lib/storage-keys"
import {
  createDefaultDeckForm,
  isDeckRecommendExecutionMode,
  normalizePersistedAlgorithms,
  parseStoredDeckForm,
  storeDeckForm,
  type DeckFormValues,
} from "./form-fields"
import { isLiveTypeLockedMode } from "./recommend-form-utils"
import type { DeckRecommendAlgorithm } from "./recommend-options"
import type { DeckRecommendExecutionMode } from "./worker-pool-policy"

const DECK_RECOMMEND_PREFERENCES_STORAGE_KEY = "haruki:deck-recommend:preferences"
// v4 / saved-config v2: the XBB exact search became the only default. An
// algorithm selection stored before that was made without XBB on offer, so it
// is dropped once and the user starts from the new default.
const DECK_RECOMMEND_PREFERENCES_VERSION = 4
const DECK_RECOMMEND_SAVED_CONFIG_VERSION = 2

/** v1 and v2 differ only in the algorithm selection. */
function isReadableDeckRecommendSavedConfigVersion(version: unknown): boolean {
  return version === 1 || version === DECK_RECOMMEND_SAVED_CONFIG_VERSION
}

/** The fields of a saved form that can be used. */
export type DeckRecommendSavedConfig = Partial<DeckFormValues>

export type DeckRecommendPreferences = {
  algorithms?: DeckRecommendAlgorithm[]
  algorithmsAuto?: boolean
  executionMode?: DeckRecommendExecutionMode
}

/** The form as the page opens with it. */
export function resolveInitialDeckForm(
  savedConfig: DeckRecommendSavedConfig,
  preferences: DeckRecommendPreferences,
): DeckFormValues {
  const defaults = createDefaultDeckForm()
  const algorithms = savedConfig.selectedAlgorithms ?? preferences.algorithms ?? []
  // A stored selection only counts while it names an algorithm; otherwise the default applies.
  const isManual = algorithms.length > 0 && resolveInitialAlgorithmSelectionIsManual(savedConfig, preferences)
  // Bonus and challenge mode used to store the "solo" they run as over the player's choice.
  const isLockedLiveType = savedConfig.liveType === "solo"
    && savedConfig.recommendMode != null
    && isLiveTypeLockedMode(savedConfig.recommendMode)
  return {
    ...defaults,
    ...savedConfig,
    ...(isLockedLiveType ? { liveType: defaults.liveType } : {}),
    selectedAlgorithms: isManual ? algorithms : defaults.selectedAlgorithms,
    algorithmSelectionMode: isManual ? "manual" : "auto",
    executionMode: savedConfig.executionMode ?? preferences.executionMode ?? defaults.executionMode,
  }
}

// --- Preferences (algorithms/execution mode) ---

export function resolveInitialAlgorithmSelectionIsManual(
  savedConfig: DeckRecommendSavedConfig,
  preferences: DeckRecommendPreferences,
): boolean {
  if (savedConfig.algorithmSelectionMode) {
    return savedConfig.algorithmSelectionMode === "manual"
  }

  return savedConfig.selectedAlgorithms != null || preferences.algorithms != null
}

/** Reads the stored preferences object; exported for its migration tests. */
export function resolveStoredDeckRecommendPreferences(parsed: Record<string, unknown>): DeckRecommendPreferences {
  const version = typeof parsed.version === "number" ? parsed.version : 1
  const executionMode = typeof parsed.executionMode === "string" && isDeckRecommendExecutionMode(parsed.executionMode)
    ? parsed.executionMode
    : undefined

  if (version < DECK_RECOMMEND_PREFERENCES_VERSION) {
    // Before v3 the execution mode was only kept alongside a customized
    // selection, and that selection is gone now.
    return { executionMode: version >= 3 ? executionMode : undefined }
  }

  const algorithms = parsed.algorithmsAuto === true ? undefined : normalizePersistedAlgorithms(parsed.algorithms)
  return {
    // An empty list cannot run; fall back to the default.
    algorithms: algorithms && algorithms.length > 0 ? algorithms : undefined,
    executionMode,
  }
}

export function readDeckRecommendPreferences(): DeckRecommendPreferences {
  if (typeof window === "undefined") {
    return {}
  }

  try {
    const raw = window.localStorage.getItem(DECK_RECOMMEND_PREFERENCES_STORAGE_KEY)
    if (!raw) {
      return {}
    }

    const parsed = asRecord(JSON.parse(raw))
    return parsed ? resolveStoredDeckRecommendPreferences(parsed) : {}
  } catch {
    return {}
  }
}

export function writeDeckRecommendPreferences(preferences: Required<DeckRecommendPreferences>) {
  if (typeof window === "undefined") {
    return
  }

  try {
    window.localStorage.setItem(DECK_RECOMMEND_PREFERENCES_STORAGE_KEY, JSON.stringify({
      ...preferences,
      version: DECK_RECOMMEND_PREFERENCES_VERSION,
    }))
  } catch {
  }
}

// --- Saved config ---

export function readDeckRecommendSavedConfig(): DeckRecommendSavedConfig {
  if (typeof window === "undefined") {
    return {}
  }

  try {
    const raw = window.localStorage.getItem(DECK_RECOMMEND_SAVED_CONFIG_STORAGE_KEY)
    if (!raw) {
      return {}
    }

    return resolveStoredDeckRecommendSavedConfig(JSON.parse(raw))
  } catch {
    return {}
  }
}

/** Reads the stored `{ version, config }` envelope; exported for its migration tests. */
export function resolveStoredDeckRecommendSavedConfig(parsed: unknown): DeckRecommendSavedConfig {
  const envelope = asRecord(parsed)
  const stored = asRecord(envelope?.config)
  if (!envelope || !stored || !isReadableDeckRecommendSavedConfigVersion(envelope.version)) {
    return {}
  }

  const config = parseStoredDeckForm(stored)
  if (envelope.version === 1) {
    delete config.selectedAlgorithms
    delete config.algorithmSelectionMode
  }
  return config
}

export function writeDeckRecommendSavedConfig(form: DeckFormValues) {
  if (typeof window === "undefined") {
    return
  }

  window.localStorage.setItem(DECK_RECOMMEND_SAVED_CONFIG_STORAGE_KEY, JSON.stringify({
    version: DECK_RECOMMEND_SAVED_CONFIG_VERSION,
    config: storeDeckForm(form),
  }))
}

export function removeDeckRecommendSavedConfig() {
  if (typeof window === "undefined") {
    return
  }

  try {
    window.localStorage.removeItem(DECK_RECOMMEND_SAVED_CONFIG_STORAGE_KEY)
  } catch {
  }
}
