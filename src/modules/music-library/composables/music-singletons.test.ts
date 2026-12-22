import { beforeAll, describe, expect, test } from "bun:test"
import { createPinia, setActivePinia } from "pinia"
import { effectScope, nextTick } from "vue"
import type { PlayerTrack } from "@/modules/music-library/player/player-track"

// The queue and the playlists belong to the page, whichever component asks
// for them first; its end must not stop what keeps them up to date.

const stored = new Map<string, string>()
const storage = {
  getItem: (key: string) => stored.get(key) ?? null,
  setItem: (key: string, value: string) => void stored.set(key, value),
  removeItem: (key: string) => void stored.delete(key),
}
Object.defineProperty(globalThis, "localStorage", { value: storage, configurable: true })
Object.defineProperty(globalThis, "sessionStorage", { value: storage, configurable: true })
const { useUserStore } = await import("@/shared/stores/user")
const { useGlobalMusicPlayer } = await import("./useGlobalMusicPlayer")
const { useMusicQueue } = await import("./useMusicQueue")
const { usePlaylists } = await import("./usePlaylists")
const { hasStoredMusicQueue, musicDock } = await import("@/modules/music-library/lib/music-dock")

beforeAll(() => setActivePinia(createPinia()))

describe("after the first component that used them is gone", () => {
  test("the queue still saves what plays", async () => {
    const first = effectScope()
    first.run(() => useMusicQueue())
    first.stop()

    const track = {
      region: "jp", musicId: 7, title: "Song", fillerSec: 0,
      vocals: [{ id: 70, url: "https://assets.test/song.mp3", label: "SEKAI" }],
    } as unknown as PlayerTrack
    useGlobalMusicPlayer().cue(track, 70, 12, 120)
    await nextTick()
    expect(JSON.parse(stored.get("haruki-toolbox:music-player:now") ?? "null")).toMatchObject({ vocalId: 70, time: 12 })
  })

  test("the playlists still follow the account", async () => {
    const first = effectScope()
    const playlists = first.run(() => usePlaylists())!
    first.stop()

    const user = useUserStore()
    user.$patch({ sessionStatus: "signed-in", userId: "1" } as never)
    await nextTick()
    expect(playlists.userId()).toBe("1")
  })
})

describe("the layout, which does not load the player for nothing,", () => {
  const track = {
    region: "jp", musicId: 8, title: "Song", fillerSec: 0,
    vocals: [{ id: 80, url: "https://assets.test/song.mp3", label: "SEKAI" }],
  } as unknown as PlayerTrack

  test("hears that there is a song, and that there is none any more", () => {
    const player = useGlobalMusicPlayer()
    player.close()
    expect(musicDock.hasTrack).toBe(false)
    player.cue(track, 80, 0, 120)
    expect(musicDock.hasTrack).toBe(true)
    player.close()
    expect(musicDock.hasTrack).toBe(false)
  })

  test("hears that songs are to be added to a playlist", () => {
    usePlaylists().requestAdd([])
    expect(musicDock.addDialogRequested).toBe(false)
    usePlaylists().requestAdd([{ region: "jp", musicId: 8 }])
    expect(musicDock.addDialogRequested).toBe(true)
  })

  test("knows of a queue from before a reload", () => {
    stored.clear()
    expect(hasStoredMusicQueue()).toBe(false)
    stored.set("haruki-toolbox:music-player:queue", "{}")
    expect(hasStoredMusicQueue()).toBe(true)
  })
})
