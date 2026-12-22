import type { SekaiRegion } from "@/types"
import { deleteSupersededMasterVersions } from "./cache"
import { holdMasterVersion } from "./master-version-lock"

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
    setTimeout(() => void letGo(former), FORMER_VERSION_GRACE_MS)
  }
  if (version) {
    const release = holdMasterVersion(region, version)
    versionsInUse.set(region, { version, release })
    await release
  }
}

/** The clean-up after the update left the version alone because this tab held it. */
async function letGo(former: VersionInUse): Promise<void> {
  const release = await former.release
  release()
  await deleteSupersededMasterVersions()
}
