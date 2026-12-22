import { shallowReactive, watch } from "vue"
import type { SekaiRegion } from "@/types"
import { useSekaiDataStore } from "@/shared/stores/sekai-data"
import { useSettingsStore } from "@/shared/stores/settings"
import { loadMusicsIndex, peekMusicsIndex, type MusicsIndex } from "@/modules/music-library/composables/useMusicsIndex"
import { resolveMusicJacketUrl } from "@/modules/music-library/lib/music-assets"

/**
 * Titles and jackets for songs named only by server and id (queue rows,
 * playlist items), from each server's song index. `ensure` fetches the
 * indexes that are not in memory; until one lands its songs read "#id".
 * An index is replaced when its server's master data moves to a new version.
 */
export type SongLookup = {
  ensure: (regions: Iterable<SekaiRegion>) => void
  has: (region: SekaiRegion, musicId: number) => boolean
  /** True once that server's index is in. */
  ready: (region: SekaiRegion) => boolean
  titleOf: (region: SekaiRegion, musicId: number) => string
  jacketOf: (region: SekaiRegion, musicId: number) => string | null
}

export function useSongLookup(): SongLookup {
  const settingsStore = useSettingsStore()
  const sekaiDataStore = useSekaiDataStore()
  const indexes = shallowReactive(new Map<SekaiRegion, MusicsIndex>())
  const requested = new Set<SekaiRegion>()

  function ensure(regions: Iterable<SekaiRegion>) {
    for (const region of regions) {
      // Only the index of the server's current master version is "in memory".
      const inMemory = peekMusicsIndex(region)
      if (inMemory) {
        if (indexes.get(region) !== inMemory) indexes.set(region, inMemory)
        continue
      }
      if (requested.has(region)) continue
      requested.add(region)
      void loadMusicsIndex(region)
        .then((index) => indexes.set(region, index))
        .catch(() => {
          // The songs keep the titles they have; the next call asks again.
        })
        .finally(() => requested.delete(region))
    }
  }

  // A newer master version on a server whose index is held: fetch that one. The old titles stay up meanwhile.
  watch(
    () => [...indexes.keys()].map((region) => `${region}:${sekaiDataStore.regionStates[region]?.masterFetchVersion ?? ""}`).join("|"),
    () => ensure([...indexes.keys()]),
  )

  const entryOf = (region: SekaiRegion, musicId: number) => indexes.get(region)?.byId.get(musicId)

  return {
    ensure,
    has: (region, musicId) => entryOf(region, musicId) != null,
    ready: (region) => indexes.has(region),
    titleOf: (region, musicId) => entryOf(region, musicId)?.title ?? `#${musicId}`,
    jacketOf: (region, musicId) => {
      const entry = entryOf(region, musicId)
      return entry ? resolveMusicJacketUrl(region, entry.assetbundleName, settingsStore.currentAssetEndpoint) : null
    },
  }
}
