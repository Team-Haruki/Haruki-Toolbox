import type { Ref } from "vue"
import type { SekaiRegion } from "@/types"
import { useMusicCatalogList } from "./useMusicCatalogList"

/** The part of the `/music` list that the song picker (`MusicSelect`) needs. */
export function useMusicLibraryList(region: Ref<SekaiRegion>) {
  const list = useMusicCatalogList(region)

  return {
    entries: list.entries,
    characterMap: list.characterMap,
    musicEventBoxes: list.musicEventBoxes,
    musicVocalCharacters: list.musicVocalCharacters,
    tagOptions: list.tagOptions,
    yearOptions: list.yearOptions,
    loading: list.loading,
    songsData: list.songsData,
    filterData: list.filterData,
    failedFilters: list.failedFilters,
  }
}
