import { describe, expect, it } from "bun:test"
import { buildMusicLibraryEntries } from "@/shared/sekai/indexes/music-data"
import { createDefaultMusicLibraryFilter, filterMusicEntries, listMusicLevelOptions, sortMusicEntries } from "./music-filter"
import { formatMusicLevel, musicLevelLabel, musicLevelOrder, parseMusicLevel } from "@/shared/sekai/indexes/music-level"
import { buildMusicProgress } from "./music-progress"
import { listMusicDifficultyPills, listMusicDifficultyRows } from "./music-view"

const musics = [1, 2, 3].map((id) => ({ id, title: String(id), publishedAt: 1 }))
const difficulties = [
  { musicId: 1, musicDifficulty: "master", playLevel: 30, isPlus: false, totalNoteCount: 1000 },
  { musicId: 2, musicDifficulty: "master", playLevel: 29, isPlus: true, totalNoteCount: 900 },
  { musicId: 2, musicDifficulty: "append", playLevel: 31, isPlus: true, totalNoteCount: 1200 },
  { musicId: 3, musicDifficulty: "master", playLevel: 29, totalNoteCount: 800 },
]
const entries = buildMusicLibraryEntries(musics, difficulties, [])

describe("plus levels", () => {
  it("keeps integer playLevel and uses the flag in every difficulty label", () => {
    const plus = entries[1]
    expect(plus.difficulties.master?.playLevel).toBe(29)
    expect(listMusicDifficultyPills(plus).map(musicLevelLabel)).toEqual(["29+", "31+"])
    expect(listMusicDifficultyRows(plus).map(musicLevelLabel)).toEqual(["29+", "31+"])
    expect(entries.map((entry) => musicLevelLabel(entry.difficulties.master))).toEqual(["30", "29+", "29"])
    expect(musicLevelLabel({ playLevel: null, isPlus: true })).toBeNull()
    expect(musicLevelOrder(undefined)).toBeNull()
  })

  it("parses the two plus signs and rejects partial or invalid input", () => {
    for (const input of ["29+", "29＋", " 29+ "]) {
      const order = parseMusicLevel(input)
      expect(order).toBe(29.5)
      expect(formatMusicLevel(order!)).toBe("29+")
    }
    for (const input of [null, "", "29++", "29.5", "+29", "0+", "100+", "-1"]) {
      expect(parseMusicLevel(input)).toBeNull()
    }
  })

  it("puts each plus between adjacent integers and filters the same chart as note count", () => {
    expect(listMusicLevelOptions(entries)).toEqual([29, 29.5, 30, 31.5])
    expect(sortMusicEntries(entries, "level", "asc", "master").map((entry) => entry.id)).toEqual([3, 2, 1])
    expect(sortMusicEntries(entries, "level", "desc", "master").map((entry) => entry.id)).toEqual([1, 2, 3])
    const filter = createDefaultMusicLibraryFilter()
    const ids = (levelMin: number, levelMax: number, noteCountExact: number | null = null) =>
      filterMusicEntries(entries, { ...filter, levelMin, levelMax, noteCountExact }).map((entry) => entry.id)
    expect(ids(29, 29)).toEqual([3])
    expect(ids(29.5, 29.5)).toEqual([2])
    expect(ids(29.5, 30)).toEqual([1, 2])
    expect(ids(29.5, 29.5, 1200)).toEqual([])
    expect(ids(31.5, 31.5, 1200)).toEqual([2])
  })

  it("separates progress rows without counting a chart twice", () => {
    const progress = buildMusicProgress({
      rawMusics: musics,
      rawMusicDifficulties: difficulties,
      rawUserMusicResults: [{ musicId: 2, musicDifficultyType: "master", playResult: "clear", fullPerfectFlg: true }],
      now: 10,
    })
    expect(progress.master.levels.map(musicLevelLabel)).toEqual(["30", "29+", "29"])
    expect(progress.master.levels.map((row) => row.allPerfect)).toEqual([0, 1, 0])
    expect(progress.master.summary.total).toBe(3)
    expect(progress.append.levels.map(musicLevelLabel)).toEqual(["31+"])
  })
})
