import { reactive } from "vue"
import { openBrowserStorage } from "@/lib/browser-storage"

/**
 * What the layout shows for music on every page. The player and the playlists
 * say so here, so that the layout can follow them without loading them: most
 * visitors never play a song.
 */
export const musicDock = reactive({
  /** There is a song, so there is a player bar. */
  hasTrack: false,
  /** "Add to playlist" has been asked for, which its dialog then answers. */
  addDialogRequested: false,
})

export const MUSIC_QUEUE_STORAGE_KEY = "haruki-toolbox:music-player:queue"

/** Whether this tab had songs lined up before a reload; `useMusicQueue` brings them back. */
export function hasStoredMusicQueue(): boolean {
  return openBrowserStorage("sessionStorage").getItem(MUSIC_QUEUE_STORAGE_KEY) !== null
}
