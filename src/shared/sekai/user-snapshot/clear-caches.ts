import { clearUserSuiteSubsetCache, sweepUserSuiteSubsetCache } from "./cache"
import { clearGameProfileCache, sweepGameProfileCache } from "./game-profile-cache"

interface GameAccountCache {
  /** Deletes one user's data, or everybody's without an id. */
  clear: (toolboxUserId?: string | number | null) => Promise<void>
  /** Deletes what is not this user's, and what was last written before `updatedBefore`. */
  keepOnly: (toolboxUserId: string, updatedBefore: number) => Promise<void>
}

/**
 * Every local cache of a user's game data. A new one belongs in this list:
 * the settings page and the session layer both clear what is named here.
 */
export const gameAccountCaches: readonly GameAccountCache[] = [
  {
    clear: (toolboxUserId) => clearGameProfileCache(toolboxUserId),
    keepOnly: (toolboxUserId, updatedBefore) => sweepGameProfileCache(toolboxUserId, updatedBefore),
  },
  {
    clear: (toolboxUserId) => clearUserSuiteSubsetCache(toolboxUserId),
    keepOnly: (toolboxUserId, updatedBefore) => sweepUserSuiteSubsetCache(toolboxUserId, updatedBefore),
  },
]

/**
 * Deletes the locally cached game data of one Toolbox user (of everybody when
 * no id is given). Every cache is tried even if one of them fails; the first
 * failure is then reported.
 */
export async function clearGameAccountCaches(toolboxUserId?: string | number | null): Promise<void> {
  const results = await Promise.allSettled(gameAccountCaches.map((cache) => cache.clear(toolboxUserId)))
  const failed = results.find((result) => result.status === "rejected")
  if (failed) {
    throw failed.reason
  }
}
