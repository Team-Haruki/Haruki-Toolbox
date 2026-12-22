import { computed, ref, type Ref } from "vue"
import type { SekaiRegion } from "@/types"
import { useCatalogResource } from "@/shared/sekai/use-catalog-resource"
import { useSekaiDataStore } from "@/shared/stores/sekai-data"

const MUSIC_PROGRESS_KEY = "music-library/progress"
const MUSIC_PROGRESS_FILES = ["musics", "musicDifficulties"] as const

// Reward statistics additionally need the achievement table and its resource
// boxes. All three are optional: resourceBoxDetails only exists on tw/kr/cn,
// and a dump without musicAchievements must still render the play progress
// (the reward sections then simply stay hidden).
const MUSIC_ACHIEVEMENTS_KEY = "music-library/achievements"
const MUSIC_ACHIEVEMENTS_FILES = [
  "musicAchievements",
  "resourceBoxes",
  "resourceBoxDetails",
] as const

function pickMusicProgressFiles(files: Record<string, unknown>) {
  return { musics: files.musics, musicDifficulties: files.musicDifficulties }
}

function pickMusicAchievementFiles(files: Record<string, unknown>) {
  return {
    musicAchievements: files.musicAchievements,
    resourceBoxes: files.resourceBoxes,
    resourceBoxDetails: files.resourceBoxDetails,
  }
}

export type UseMusicProgressMasterDataOptions = {
  /** Also load the music achievement + resource box masters. */
  withAchievements?: boolean
}

/**
 * The raw `musics` + `musicDifficulties` masterdata for the selected game
 * account's server. `region` is null while no account is selected.
 */
export function useMusicProgressMasterData(
  region: Ref<SekaiRegion | null>,
  options: UseMusicProgressMasterDataOptions = {},
) {
  const sekaiDataStore = useSekaiDataStore()
  const progress = useCatalogResource(region, MUSIC_PROGRESS_KEY, MUSIC_PROGRESS_FILES, pickMusicProgressFiles)
  const achievements = useCatalogResource(region, MUSIC_ACHIEVEMENTS_KEY, MUSIC_ACHIEVEMENTS_FILES, pickMusicAchievementFiles, {
    optional: MUSIC_ACHIEVEMENTS_FILES,
    enabled: ref(options.withAchievements === true),
  })

  return {
    rawMusics: computed(() => progress.data.value?.musics ?? null),
    rawMusicDifficulties: computed(() => progress.data.value?.musicDifficulties ?? null),
    rawMusicAchievements: computed(() => achievements.data.value?.musicAchievements ?? null),
    rawResourceBoxes: computed(() => achievements.data.value?.resourceBoxes ?? null),
    rawResourceBoxDetails: computed(() => achievements.data.value?.resourceBoxDetails ?? null),
    loading: computed(() => progress.loading.value || achievements.loading.value),
    error: progress.error,
    regionState: computed(() => region.value ? sekaiDataStore.regionStates[region.value] : null),
    refresh: async () => {
      await Promise.all([progress.revalidate(), achievements.revalidate()])
    },
  }
}
