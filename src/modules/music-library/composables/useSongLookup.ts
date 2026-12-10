import { shallowReactive } from "vue"
import type { SekaiRegion } from "@/types"
import { useSettingsStore } from "@/shared/stores/settings"
import { loadMusicsIndex, peekMusicsIndex, type MusicsIndex } from "@/modules/music-library/composables/useMusicsIndex"
import { resolveMusicJacketUrl } from "@/modules/music-library/lib/music-assets"

/**
 * Titles and jackets for songs named only by server and id (queue rows,
 * playlist items), from each server's song index. `ensure` fetches the
 * indexes that are not in memory; until one lands its songs read "#id".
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
  const indexes = shallowReactive(new Map<SekaiRegion, MusicsIndex>())
  const requested = new Set<SekaiRegion>()

  function ensure(regions: Iterable<SekaiRegion>) {
    for (const region of regions) {
      if (indexes.has(region) || requested.has(region)) continue
      const inMemory = peekMusicsIndex(region)
      if (inMemory) {
        indexes.set(region, inMemory)
        continue
      }
      requested.add(region)
      void loadMusicsIndex(region)
        .then((index) => indexes.set(region, index))
        .catch(() => {
          // The songs keep their "#id" titles; the next call asks again.
          requested.delete(region)
        })
    }
  }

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
