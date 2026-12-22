import type { Ref } from "vue"
import type { SekaiRegion } from "@/types"
import { useSekaiCatalogStore } from "@/shared/sekai/catalog-store"
import { reportUncoveredFields, requireReadableRows } from "@/shared/sekai/master-shape"
import { useCatalogResource, type CatalogResource } from "@/shared/sekai/use-catalog-resource"
import { buildMusicLibraryEntries, type MusicLibraryEntry } from "@/shared/sekai/indexes/music-data"

/**
 * The only resource that reads `musics.json`, `musicDifficulties.json`,
 * `musicTags.json` and `musicCategories.json`. Event-box / World Link tags
 * are derived by the music list composable from the events index.
 */
export const MUSICS_INDEX_KEY = "music-library/index"
export const MUSICS_INDEX_FILES = ["musics", "musicDifficulties", "musicTags", "musicCategories"] as const
/**
 * `musicTags` is absent on some regions, and `musicCategories` only exists on
 * jp so far — the other four still carry `musics.categories` inline.
 */
export const MUSICS_INDEX_OPTIONAL = ["musicTags", "musicCategories"] as const

export type MusicsIndex = {
  /** Every song, in id order. */
  entries: MusicLibraryEntry[]
  byId: Map<number, MusicLibraryEntry>
  /** False on a region shipping neither shape; MV-type filters hide themselves. */
  hasCategories: boolean
}

export function buildMusicsIndex(files: Record<string, unknown>): MusicsIndex {
  const entries = buildMusicLibraryEntries(
    files.musics,
    files.musicDifficulties,
    files.musicTags,
    files.musicCategories,
  )
  requireReadableRows("musics", files.musics, entries.length)
  reportUncoveredFields("musics", entries, {
    difficulties: (entry) => Object.keys(entry.difficulties).length > 0,
    categories: (entry) => entry.categories.length > 0,
    tags: (entry) => entry.tags.length > 0,
  })
  entries.sort((a, b) => a.id - b.id)
  const byId = new Map<number, MusicLibraryEntry>()
  let hasCategories = false
  for (const entry of entries) {
    byId.set(entry.id, entry)
    if (entry.categories.length > 0) {
      hasCategories = true
    }
  }
  return { entries, byId, hasCategories }
}

export function useMusicsIndex(region: Ref<SekaiRegion | null>): CatalogResource<MusicsIndex> {
  return useCatalogResource(region, MUSICS_INDEX_KEY, MUSICS_INDEX_FILES, buildMusicsIndex, {
    optional: MUSICS_INDEX_OPTIONAL,
  })
}

/** The same resource for code that runs outside a component (the play queue). */
export async function loadMusicsIndex(region: SekaiRegion): Promise<MusicsIndex> {
  const result = await useSekaiCatalogStore().getResource(region, MUSICS_INDEX_KEY, MUSICS_INDEX_FILES, buildMusicsIndex, {
    optional: MUSICS_INDEX_OPTIONAL,
  })
  return result.value
}

/** The index when it is already in memory for the region's current master version. */
export function peekMusicsIndex(region: SekaiRegion): MusicsIndex | null {
  return useSekaiCatalogStore().peek<MusicsIndex>(region, MUSICS_INDEX_KEY)
}
