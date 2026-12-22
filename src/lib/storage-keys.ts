/**
 * Saved page state that names a game account. The keys are apart from the
 * pages that own the state because ending a session clears those names
 * (`src/account-data-stores.ts`) without loading the pages.
 */
export const DECK_RECOMMEND_SAVED_CONFIG_STORAGE_KEY = "haruki:deck-recommend:saved-config"
export const RANK_BORDER_STATE_STORAGE_KEY = "haruki:rank-border:state"
