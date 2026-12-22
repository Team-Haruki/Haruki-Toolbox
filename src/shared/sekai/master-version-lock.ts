import type { SekaiRegion } from "@/types"

/**
 * Who still reads a stored master version. A tab marks the version it reads
 * with a shared Web Lock, which the browser takes back when the tab is gone;
 * a version is deleted only under the same lock held alone.
 */
function lockName(region: SekaiRegion, version: string): string {
  return `sekai-master:${region}:${version}`
}

function lockManager(): LockManager | null {
  return typeof navigator === "undefined" ? null : navigator.locks ?? null
}

/** Longest wait for a tab that is deleting the version, in case it was frozen while doing so. */
const HOLD_TIMEOUT_MS = 2000

/** Marks a version as read until the returned function is called. */
export async function holdMasterVersion(region: SekaiRegion, version: string): Promise<() => void> {
  const locks = lockManager()
  if (!locks) {
    return () => undefined
  }
  return new Promise((resolve) => {
    const options: LockOptions = { mode: "shared", signal: AbortSignal.timeout(HOLD_TIMEOUT_MS) }
    locks.request(lockName(region, version), options, () => new Promise<void>((release) => {
      resolve(release)
    })).catch(() => resolve(() => undefined))
  })
}

/** Runs `task` when nobody reads the version; a browser without Web Locks cannot tell, so it never runs there. */
export async function withUnreadMasterVersion(
  region: SekaiRegion,
  version: string,
  task: () => Promise<void>,
): Promise<void> {
  await lockManager()?.request(lockName(region, version), { ifAvailable: true }, async (lock) => {
    if (lock) {
      await task()
    }
  })
}

/** A run that started on a version may read it for a while after the region moved on. */
const FORMER_VERSION_GRACE_MS = 10 * 60 * 1000

type VersionInUse = { version: string; release: Promise<() => void> }
const versionsInUse = new Map<SekaiRegion, VersionInUse>()

/** Keeps the version this tab reads from being deleted by another tab; null once it reads none. */
export async function markMasterVersionInUse(region: SekaiRegion, version: string | null): Promise<void> {
  const former = versionsInUse.get(region)
  if (former?.version === version) {
    await former.release
    return
  }
  if (former) {
    versionsInUse.delete(region)
    setTimeout(() => void former.release.then((release) => release()), FORMER_VERSION_GRACE_MS)
  }
  if (version) {
    const release = holdMasterVersion(region, version)
    versionsInUse.set(region, { version, release })
    await release
  }
}
