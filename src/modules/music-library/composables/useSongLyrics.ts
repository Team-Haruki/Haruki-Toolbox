import { computed, ref, shallowRef, toValue, watch, type ComputedRef, type MaybeRefOrGetter, type Ref, type ShallowRef } from "vue"
import { AssetHttpError, loadWithAssetFallback } from "@/shared/sekai/asset-fallback"
import { resolveSekaiLyricsFallbackRootUrl, resolveSekaiLyricsRootUrl } from "@/shared/sekai/data-sources"
import { useSettingsStore } from "@/shared/stores/settings"
import { lyricsFileName, parseLyricsManifest, parseSongLyrics, type SongLyrics } from "@/modules/music-library/lib/lyrics"

/** The manifest is asked for again after this long, so a tab left open picks up new songs. */
const MANIFEST_MAX_AGE_MS = 10 * 60_000
/** A manifest that could not be fetched is not asked for again sooner than this. */
const MANIFEST_RETRY_MS = 60_000
/** Parsed songs kept in memory: the queue's neighbours and a page or two. */
const SONG_CACHE_LIMIT = 12
const LYRICS_TIMEOUT_MS = 15_000

type Manifest = Map<number, string>

// Reactive, so "does this song have lyrics" answers itself when the manifest lands.
const manifest = shallowRef<Manifest | null>(null)
let manifestAt = 0
let manifestFailedAt = 0
let manifestRequest: Promise<Manifest | null> | null = null
// Once the chosen host has failed, the rest of the visit stays on the fallback.
let stickToFallback = false

const songs = new Map<string, SongLyrics | null>()

async function getJson(url: string, revalidate: boolean): Promise<unknown> {
  // Without a limit the fallback host would only be tried once the browser gives up on the first one.
  const response = await fetch(url, {
    cache: revalidate ? "no-cache" : "default",
    signal: AbortSignal.timeout(LYRICS_TIMEOUT_MS),
  })
  if (!response.ok) {
    throw new AssetHttpError(url, response.status)
  }
  return response.json()
}

async function loadFromLyricsHost(file: string, revalidate: boolean): Promise<unknown> {
  const preference = useSettingsStore().currentAssetEndpoint
  const fallback = resolveSekaiLyricsFallbackRootUrl(preference)
  const primary = stickToFallback && fallback ? fallback : resolveSekaiLyricsRootUrl(preference)
  const loaded = await loadWithAssetFallback(primary, fallback, (root) => getJson(`${root}/${file}`, revalidate))
  if (loaded.usedFallback) {
    stickToFallback = true
  }
  return loaded.value
}

/**
 * Which songs have lyrics. Null when the mirror cannot be reached: lyrics
 * are an extra, so every caller treats that as "none" rather than an error.
 */
function ensureManifest(): Promise<Manifest | null> {
  const now = Date.now()
  if (manifest.value && now - manifestAt < MANIFEST_MAX_AGE_MS) {
    return Promise.resolve(manifest.value)
  }
  if (now - manifestFailedAt < MANIFEST_RETRY_MS) {
    // Not asked again yet; an older list, when there is one, still serves.
    return Promise.resolve(manifest.value)
  }
  manifestRequest ??= loadFromLyricsHost("version.json", true)
    .then((raw) => {
      const parsed = parseLyricsManifest(raw)
      if (!parsed) {
        throw new Error("lyrics manifest is malformed")
      }
      manifest.value = parsed
      manifestAt = Date.now()
      return parsed
    })
    .catch(() => {
      manifestFailedAt = Date.now()
      // A stale list is still right about nearly every song.
      return manifest.value
    })
    .finally(() => {
      manifestRequest = null
    })
  return manifestRequest
}

/** Null when the song has no lyrics; rejects when its file is listed but cannot be loaded. */
async function loadSongLyrics(musicId: number): Promise<SongLyrics | null> {
  const hash = (await ensureManifest())?.get(musicId)
  if (!hash) {
    return null
  }
  const file = lyricsFileName(musicId, hash)
  if (songs.has(file)) {
    const cached = songs.get(file) ?? null
    // Refresh its place in the eviction order.
    songs.delete(file)
    songs.set(file, cached)
    return cached
  }
  let raw: unknown
  try {
    raw = await loadFromLyricsHost(file, false)
  } catch (error) {
    if (error instanceof AssetHttpError && error.status === 404) {
      return null
    }
    throw error
  }
  const lyrics = parseSongLyrics(raw)
  songs.set(file, lyrics)
  while (songs.size > SONG_CACHE_LIMIT) {
    const oldest = songs.keys().next().value
    if (oldest == null) break
    songs.delete(oldest)
  }
  return lyrics
}

/**
 * Whether the song is listed as having lyrics (false until the manifest is
 * in): what decides if a page offers them at all.
 */
export function useLyricsAvailability(musicId: MaybeRefOrGetter<number | null>): ComputedRef<boolean> {
  void ensureManifest()
  return computed(() => {
    const id = toValue(musicId)
    return id != null && (manifest.value?.has(id) ?? false)
  })
}

export type SongLyricsStatus = "idle" | "loading" | "ready" | "none" | "error"

export type SongLyricsResource = {
  lyrics: ShallowRef<SongLyrics | null>
  status: Ref<SongLyricsStatus>
  reload: () => void
}

/** The lyrics of one song, loaded while `enabled` (a closed panel fetches nothing). */
export function useSongLyrics(
  musicId: MaybeRefOrGetter<number | null>,
  enabled: MaybeRefOrGetter<boolean> = true,
): SongLyricsResource {
  const lyrics = shallowRef<SongLyrics | null>(null)
  const status = ref<SongLyricsStatus>("idle")
  let token = 0

  async function load() {
    const id = toValue(musicId)
    const current = ++token
    if (id == null || !toValue(enabled)) {
      lyrics.value = null
      status.value = "idle"
      return
    }
    lyrics.value = null
    status.value = "loading"
    try {
      const loaded = await loadSongLyrics(id)
      if (current !== token) return
      lyrics.value = loaded
      status.value = loaded ? "ready" : "none"
    } catch {
      if (current !== token) return
      status.value = "error"
    }
  }

  watch(() => [toValue(musicId), toValue(enabled)] as const, () => void load(), { immediate: true })

  return { lyrics, status, reload: () => void load() }
}
