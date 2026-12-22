import { clearUserSuiteSubsetCache } from "./cache"
import { clearGameProfileCache } from "./game-profile-cache"

type GameAccountCacheCleaner = (toolboxUserId?: string | number | null) => Promise<void>

/** Every IndexedDB cache that holds a Toolbox user's game data; add a new one here. */
const GAME_ACCOUNT_CACHE_CLEANERS: readonly GameAccountCacheCleaner[] = [
  clearGameProfileCache,
  clearUserSuiteSubsetCache,
]

/**
 * Deletes the locally cached game data of one Toolbox user (of everybody when
 * no id is given). Every cache is tried even if one of them fails; the first
 * failure is then reported.
 */
export async function clearGameAccountCaches(
  toolboxUserId?: string | number | null,
  cleaners: readonly GameAccountCacheCleaner[] = GAME_ACCOUNT_CACHE_CLEANERS,
): Promise<void> {
  const results = await Promise.allSettled(cleaners.map((clear) => clear(toolboxUserId)))
  const failed = results.find((result) => result.status === "rejected")
  if (failed) {
    throw failed.reason
  }
}
