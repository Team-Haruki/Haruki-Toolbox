import type { Ref } from "vue"
import type { SekaiRegion } from "@/types"
import { useSekaiCatalogStore } from "@/shared/sekai/catalog-store"
import { useCatalogResource, type CatalogResource } from "@/shared/sekai/use-catalog-resource"
import {
  buildMusicVocalCharacterMap,
  buildMusicVocalsByMusic,
  type MusicVocalCharacterSummary,
  type MusicVocalEntry,
} from "@/modules/music-library/lib/music-data"

/**
 * The only resource that reads `musicVocals.json`: singer summaries for the
 * list's character filter plus every vocal version grouped by song for the
 * detail page's player.
 */
export const MUSIC_VOCALS_KEY = "music-library/vocals"
export const MUSIC_VOCALS_FILES = ["musicVocals"] as const

export type MusicVocalsIndex = {
  byMusic: Map<number, MusicVocalEntry[]>
  characterSummaries: Map<number, MusicVocalCharacterSummary>
}

export function buildMusicVocalsIndex(files: Record<string, unknown>): MusicVocalsIndex {
  return {
    byMusic: buildMusicVocalsByMusic(files.musicVocals),
    characterSummaries: buildMusicVocalCharacterMap(files.musicVocals),
  }
}

export function useMusicVocalsResource(region: Ref<SekaiRegion>): CatalogResource<MusicVocalsIndex> {
  return useCatalogResource(region, MUSIC_VOCALS_KEY, MUSIC_VOCALS_FILES, buildMusicVocalsIndex)
}

/** The same resource for code that runs outside a component (the play queue). */
export async function loadMusicVocalsIndex(region: SekaiRegion): Promise<MusicVocalsIndex> {
  const result = await useSekaiCatalogStore().getResource(region, MUSIC_VOCALS_KEY, MUSIC_VOCALS_FILES, buildMusicVocalsIndex)
  return result.value
}

export function peekMusicVocalsIndex(region: SekaiRegion): MusicVocalsIndex | null {
  return useSekaiCatalogStore().peek<MusicVocalsIndex>(region, MUSIC_VOCALS_KEY)
}
