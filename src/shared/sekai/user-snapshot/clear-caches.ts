import { clearUserSuiteSubsetCache } from "./cache"
import { clearGameProfileCache } from "./game-profile-cache"

/**
 * Deletes the locally cached game data of one Toolbox user (of everybody when
 * no id is given). A new cache of a user's game data belongs in this list.
 * Every cache is tried even if one of them fails; the first failure is then
 * reported.
 */
export async function clearGameAccountCaches(toolboxUserId?: string | number | null): Promise<void> {
  const results = await Promise.allSettled([
    clearGameProfileCache(toolboxUserId),
    clearUserSuiteSubsetCache(toolboxUserId),
  ])
  const failed = results.find((result) => result.status === "rejected")
  if (failed) {
    throw failed.reason
  }
}
