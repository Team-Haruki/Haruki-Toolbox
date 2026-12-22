import type { SekaiRegion } from "@/types"
import { getAccessibleGameAccountsRef, invalidateAccessibleGameAccounts, type AccessibleGameAccount } from "./accessible-accounts"
import { isLapsedGrantError } from "./missing-data"

// The list a lapsed grant was found in and that is being asked for again:
// several parts of a page find out at the same time.
let staleList: readonly AccessibleGameAccount[] | null = null

/**
 * Runs a read of a player's data. When the answer says that the owner took
 * the grant back (or it ran out), what this browser kept of that data goes,
 * and the account list is asked for again, so the entry drops out of every
 * selector. The error still reaches the caller.
 */
export async function withLapsedGrantCleanup<T>(
  player: { server: SekaiRegion; gameUserId: string | number },
  clearCache: () => Promise<void>,
  read: () => Promise<T>,
): Promise<T> {
  try {
    return await read()
  } catch (error) {
    const list = getAccessibleGameAccountsRef().value
    const entry = list?.find((account) =>
      account.server === player.server && account.gameUserId === String(player.gameUserId).trim())
    if (isLapsedGrantError(error, entry?.ownership)) {
      await clearCache().catch(() => undefined)
      if (staleList !== list) {
        staleList = list
        invalidateAccessibleGameAccounts()
      }
    }
    throw error
  }
}
