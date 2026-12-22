/**
 * What this browser keeps about an account outside the user store: cached
 * game data and remembered account choices. The keepers live in shared and
 * feature code and are registered in `src/main.ts`; the session layer decides
 * when they delete.
 */
export interface AccountDataStore {
  /** Deletes what is kept, for every account. */
  clear: () => Promise<void> | void
  /** Deletes what belongs to other accounts, and what was last written before `updatedBefore` (epoch ms). */
  keepOnly?: (userId: string, updatedBefore: number) => Promise<void> | void
}

/** Cached game data that was not refreshed for this long is deleted, whoever it belongs to. */
const ACCOUNT_DATA_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000

/** Longest a sign-out waits for the deletes: a blocked database must not hold it back. */
const CLEAR_TIMEOUT_MS = 2000

const stores = new Set<AccountDataStore>()

/** Returns a function that removes the store again. */
export function registerAccountData(store: AccountDataStore): () => void {
  stores.add(store)
  return () => {
    stores.delete(store)
  }
}

/** Best effort: one store that fails does not keep the others from deleting. */
async function runOnStores(run: (store: AccountDataStore) => Promise<void> | void): Promise<void> {
  await Promise.allSettled([...stores].map(async (store) => run(store)))
}

/**
 * For a session that is confirmed over. Everything goes, not only what
 * belongs to the account that was signed in: a new tab that finds the session
 * gone does not know whose it was.
 */
export async function clearAccountData(): Promise<void> {
  await Promise.race([
    runOnStores((store) => store.clear()),
    new Promise<void>((resolve) => setTimeout(resolve, CLEAR_TIMEOUT_MS)),
  ])
}

/** For a session that is confirmed to belong to `userId`. */
export async function sweepAccountData(userId: string, now = Date.now()): Promise<void> {
  await runOnStores((store) => store.keepOnly?.(userId, now - ACCOUNT_DATA_MAX_AGE_MS))
}
