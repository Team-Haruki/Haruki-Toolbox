import { inject, provide, type InjectionKey, type Ref } from "vue"
import { useI18n } from "vue-i18n"
import type { SekaiRegion } from "@/types"
import type { CatalogCharacter } from "@/shared/sekai/catalog"
import type { SekaiAssetEndpointPreference } from "@/shared/sekai/types"
import type { MusicLibraryEntry, MusicVocalEntry } from "@/modules/music-library/lib/music-data"
import type { QueueItem } from "@/modules/music-library/player/play-queue"
import { useGlobalMusicPlayer } from "./useGlobalMusicPlayer"
import { createMusicPlayerTrack } from "./useMusicPlayerTrack"
import { useMusicQueue } from "./useMusicQueue"

export type MusicListPlayer = {
  /** The song has at least one version with audio (false until the vocals index is loaded). */
  canPlay: (entry: MusicLibraryEntry) => boolean
  isCurrent: (entry: MusicLibraryEntry) => boolean
  isPlaying: (entry: MusicLibraryEntry) => boolean
  /**
   * Plays the song now, in its preferred version (settings), or pauses /
   * resumes it when it is the one loaded. The queue is kept: the song joins
   * it after the current one.
   */
  toggle: (entry: MusicLibraryEntry) => void
  /** Replaces the queue with these songs (those with audio), in this order, and starts the first. */
  playAll: (entries: readonly MusicLibraryEntry[]) => void
}

const MUSIC_LIST_PLAYER_KEY: InjectionKey<MusicListPlayer> = Symbol("music-list-player")

export type MusicListPlayerOptions = {
  region: Ref<SekaiRegion>
  preference: Ref<SekaiAssetEndpointPreference>
  vocalsByMusic: Ref<ReadonlyMap<number, readonly MusicVocalEntry[]> | null>
  characterMap: Ref<ReadonlyMap<number, CatalogCharacter>>
}

/** Lets the tiles and rows under a song list start playback without the list passing handlers down. */
export function provideMusicListPlayer(options: MusicListPlayerOptions): MusicListPlayer {
  const { t, te } = useI18n()
  const player = useGlobalMusicPlayer()
  const queue = useMusicQueue()

  const vocalsOf = (entry: MusicLibraryEntry) => options.vocalsByMusic.value?.get(entry.id) ?? []
  const isCurrent = (entry: MusicLibraryEntry) => (
    player.state.track?.musicId === entry.id && player.state.track.region === options.region.value
  )
  const canPlay = (entry: MusicLibraryEntry) => vocalsOf(entry).some((vocal) => vocal.assetbundleName)
  const itemOf = (entry: MusicLibraryEntry): QueueItem => ({ region: options.region.value, musicId: entry.id, vocalId: null })
  const trackOf = (entry: MusicLibraryEntry) => createMusicPlayerTrack({
    region: options.region.value,
    preference: options.preference.value,
    entry,
    vocals: vocalsOf(entry),
    characterMap: options.characterMap.value,
  }, { t, te })

  const listPlayer: MusicListPlayer = {
    canPlay,
    isCurrent,
    isPlaying: (entry) => isCurrent(entry) && player.playing.value,
    toggle: (entry) => {
      // Not while the queue is on its way to another song: `playNow` then replaces that start.
      if (isCurrent(entry) && queue.isSettledOn(itemOf(entry))) {
        player.toggle()
        return
      }
      const track = trackOf(entry)
      if (track) {
        queue.playNow(itemOf(entry), { track })
      }
    },
    playAll: (entries) => {
      const playable = entries.filter(canPlay)
      if (playable.length > 0) {
        queue.playAll(playable.map(itemOf), 0, { track: trackOf(playable[0]) })
      }
    },
  }
  provide(MUSIC_LIST_PLAYER_KEY, listPlayer)
  return listPlayer
}

/** Null outside a song list that offers playback (the deck-recommend song picker, for one). */
export function useMusicListPlayer(): MusicListPlayer | null {
  return inject(MUSIC_LIST_PLAYER_KEY, null)
}
