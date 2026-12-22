/**
 * Turns a queued song (server + id) into what the player plays. The queue
 * holds only references, so a thousand-song playlist costs nothing until a
 * song comes up; then its server's indexes are read through the catalog
 * store, which keeps them in memory and in IndexedDB.
 */
import type { CatalogCharacter } from "@/shared/sekai/catalog"
import { loadCharactersIndex, peekCharactersIndex } from "@/shared/sekai/catalog-resources"
import { i18n, translate } from "@/shared/i18n"
import { useSettingsStore } from "@/shared/stores/settings"
import type { MusicVocalEntry } from "@/shared/sekai/indexes/music-data"
import type { QueueItem } from "@/modules/music-library/player/play-queue"
import { findPlayerVocal, pickPreferredVocal, type PlayerTrack, type PlayerVocal } from "@/modules/music-library/player/player-track"
import { loadMusicsIndex, peekMusicsIndex, type MusicsIndex } from "@/shared/sekai/indexes/use-musics-index"
import { loadMusicVocalsIndex, peekMusicVocalsIndex, type MusicVocalsIndex } from "./useMusicVocalsResource"
import { createMusicPlayerTrack } from "./useMusicPlayerTrack"

const NO_VOCALS: readonly MusicVocalEntry[] = []
const NO_CHARACTERS: ReadonlyMap<number, CatalogCharacter> = new Map()

const translator = {
  t: (key: string) => translate(key),
  te: (key: string) => i18n.global.te(key),
}

function build(
  item: QueueItem,
  musics: MusicsIndex,
  vocals: MusicVocalsIndex,
  characterMap: ReadonlyMap<number, CatalogCharacter>,
): PlayerTrack | null {
  const entry = musics.byId.get(item.musicId)
  if (!entry) {
    return null
  }
  return createMusicPlayerTrack({
    region: item.region,
    preference: useSettingsStore().currentAssetEndpoint,
    entry,
    vocals: vocals.byMusic.get(item.musicId) ?? NO_VOCALS,
    characterMap,
  }, translator)
}

/**
 * The track when its server's song and vocal indexes are already in memory
 * (any music page of that server has loaded them): a play button can then
 * start the audio inside the click itself, which browsers require for the
 * first sound of a visit.
 */
export function peekQueueTrack(item: QueueItem): PlayerTrack | null {
  const musics = peekMusicsIndex(item.region)
  const vocals = peekMusicVocalsIndex(item.region)
  if (!musics || !vocals) {
    return null
  }
  return build(item, musics, vocals, peekCharactersIndex(item.region)?.characterMap ?? NO_CHARACTERS)
}

/**
 * Null when the server does not have the song, or the song has no audio
 * (a few entries ship only a chart). Rejects when the master data itself
 * cannot be loaded.
 */
export async function resolveQueueTrack(item: QueueItem): Promise<PlayerTrack | null> {
  const [musics, vocals, characters] = await Promise.all([
    loadMusicsIndex(item.region),
    loadMusicVocalsIndex(item.region),
    // Singer names are decoration: a song still plays without them.
    loadCharactersIndex(item.region).catch(() => null),
  ])
  return build(item, musics, vocals, characters?.characterMap ?? NO_CHARACTERS)
}

/** The version a queued song starts with: its pinned one while the song still has it, else the listener's preferred kind. */
export function pickQueueVocal(track: PlayerTrack, vocalId: number | null): PlayerVocal {
  return findPlayerVocal(track, vocalId) ?? pickPreferredVocal(track, useSettingsStore().preferredVocalType)
}
