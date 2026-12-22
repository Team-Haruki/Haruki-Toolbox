import { describe, expect, it } from "bun:test"
import type { MusicLibraryEntry } from "@/shared/sekai/indexes/music-data"
import {
  createDefaultMusicLibraryFilter,
  excludeUnreleasedMusicEntries,
  filterMusicEntries,
  getMusicPublishedYear,
  isMusicEntryUnreleased,
  listMusicCategoryOptions,
  listMusicTagOptions,
  listMusicYearOptions,
  matchesMusicSearch,
  resolveMusicLevelBounds,
  sortMusicEntries,
} from "./music-filter"

function makeEntry(overrides: Partial<MusicLibraryEntry>): MusicLibraryEntry {
  return {
    id: 1,
    title: "Untitled",
    pronunciation: "",
    lyricist: "",
    composer: "",
    arranger: "",
    categories: [],
    assetbundleName: "",
    publishedAt: null,
    fillerSec: null,
    releaseConditionId: null,
    tags: [],
    difficulties: {},
    ...overrides,
  }
}

const ENTRIES: MusicLibraryEntry[] = [
  makeEntry({
    id: 1,
    title: "Tell Your World",
    pronunciation: "てるゆあわーるど",
    publishedAt: Date.UTC(2020, 8, 30),
    tags: ["vocaloid"],
    difficulties: {
      easy: { playLevel: 5, totalNoteCount: 220 },
      master: { playLevel: 26, totalNoteCount: 886 },
    },
  }),
  makeEntry({
    id: 2,
    title: "Bitter Choco Decoration",
    publishedAt: Date.UTC(2021, 3, 10),
    tags: ["street"],
    difficulties: {
      master: { playLevel: 30, totalNoteCount: 1200 },
      append: { playLevel: 29, totalNoteCount: 1002 },
    },
  }),
  makeEntry({
    id: 3,
    title: "aNother oNe",
    publishedAt: Date.UTC(2021, 10, 5),
    tags: ["street", "vocaloid"],
    difficulties: {
      easy: { playLevel: 7, totalNoteCount: 300 },
    },
  }),
]

describe("matchesMusicSearch", () => {
  it("matches title case-insensitively and matches pronunciation", () => {
    expect(matchesMusicSearch(ENTRIES[0], "tell your")).toBe(true)
    expect(matchesMusicSearch(ENTRIES[0], "てるゆあ")).toBe(true)
    expect(matchesMusicSearch(ENTRIES[0], "  ")).toBe(true)
    expect(matchesMusicSearch(ENTRIES[0], "missing")).toBe(false)
  })

  it("matches when the entry id is in the alias match set", () => {
    expect(matchesMusicSearch(ENTRIES[0], "虾", new Set([ENTRIES[0].id]))).toBe(true)
    expect(matchesMusicSearch(ENTRIES[0], "虾", new Set([999]))).toBe(false)
    expect(matchesMusicSearch(ENTRIES[0], "虾")).toBe(false)
  })

  it("matches ids with or without the hash prefix and romaji of the pronunciation", () => {
    expect(matchesMusicSearch(ENTRIES[1], "#2")).toBe(true)
    expect(matchesMusicSearch(ENTRIES[1], "2")).toBe(true)
    expect(matchesMusicSearch(ENTRIES[0], "teruyua")).toBe(true)
    expect(matchesMusicSearch(ENTRIES[0], "#3")).toBe(false)
  })

  it("never matches ids as substrings: bare numbers are exact, #prefix is a prefix", () => {
    const twelve = makeEntry({ id: 12, title: "Twelve" })
    const hundredTwenty = makeEntry({ id: 120, title: "Hundred twenty" })
    expect(matchesMusicSearch(twelve, "1")).toBe(false)
    expect(matchesMusicSearch(twelve, "2")).toBe(false)
    expect(matchesMusicSearch(twelve, "12")).toBe(true)
    expect(matchesMusicSearch(hundredTwenty, "12")).toBe(false)
    expect(matchesMusicSearch(twelve, "#1")).toBe(true)
    expect(matchesMusicSearch(hundredTwenty, "#12")).toBe(true)
    expect(matchesMusicSearch(hundredTwenty, "#2")).toBe(false)
    // Digits still search titles.
    expect(matchesMusicSearch(makeEntry({ id: 7, title: "1925" }), "19")).toBe(true)
  })
})

describe("filterMusicEntries", () => {
  it("returns everything with the default filter", () => {
    expect(filterMusicEntries(ENTRIES, createDefaultMusicLibraryFilter())).toHaveLength(3)
  })

  it("filters by a single tag", () => {
    const filter = { ...createDefaultMusicLibraryFilter(), tags: ["street"] }
    expect(filterMusicEntries(ENTRIES, filter).map((entry) => entry.id)).toEqual([2, 3])
  })

  it("matches any of multiple selected tags", () => {
    const filter = { ...createDefaultMusicLibraryFilter(), tags: ["vocaloid", "missing_tag"] }
    expect(filterMusicEntries(ENTRIES, filter).map((entry) => entry.id)).toEqual([1, 3])
  })

  it("filters by published year", () => {
    const filter = { ...createDefaultMusicLibraryFilter(), year: 2021 }
    expect(filterMusicEntries(ENTRIES, filter).map((entry) => entry.id)).toEqual([2, 3])
  })

  it("filters by level range on the selected difficulty", () => {
    const filter = {
      ...createDefaultMusicLibraryFilter(),
      difficulty: "master" as const,
      levelMin: 27,
      levelMax: null,
    }
    expect(filterMusicEntries(ENTRIES, filter).map((entry) => entry.id)).toEqual([2])
  })

  it("requires the selected difficulty to exist", () => {
    const filter = { ...createDefaultMusicLibraryFilter(), difficulty: "append" as const }
    expect(filterMusicEntries(ENTRIES, filter).map((entry) => entry.id)).toEqual([2])
  })

  it("filters by level range across all difficulties when none is selected", () => {
    const filter = { ...createDefaultMusicLibraryFilter(), levelMin: 6, levelMax: 8 }
    expect(filterMusicEntries(ENTRIES, filter).map((entry) => entry.id)).toEqual([3])
  })

  it("filters by exact note count", () => {
    const filter = { ...createDefaultMusicLibraryFilter(), noteCountExact: 1002 }
    expect(filterMusicEntries(ENTRIES, filter).map((entry) => entry.id)).toEqual([2])
  })

  it("ignores exact note count when a difficulty without it is selected", () => {
    const filter = {
      ...createDefaultMusicLibraryFilter(),
      difficulty: "master" as const,
      noteCountExact: 1002,
    }
    expect(filterMusicEntries(ENTRIES, filter)).toEqual([])
  })

  it("filters by note count range", () => {
    const filter = {
      ...createDefaultMusicLibraryFilter(),
      noteCountMode: "range" as const,
      noteCountMin: 250,
      noteCountMax: 900,
    }
    expect(filterMusicEntries(ENTRIES, filter).map((entry) => entry.id)).toEqual([1, 3])
  })

  it("combines search with other filters", () => {
    const filter = { ...createDefaultMusicLibraryFilter(), search: "another", tags: ["street"] }
    expect(filterMusicEntries(ENTRIES, filter).map((entry) => entry.id)).toEqual([3])
  })

  it("filters by MV category and by the presence of an APPEND chart", () => {
    const entries = [
      makeEntry({ id: 1, categories: ["mv"], difficulties: { append: { playLevel: 30, totalNoteCount: 1 } } }),
      makeEntry({ id: 2, categories: ["mv_2d", "image"] }),
      makeEntry({ id: 3, categories: [] }),
    ]
    const byCategory = { ...createDefaultMusicLibraryFilter(), categories: ["mv", "image"] }
    expect(filterMusicEntries(entries, byCategory).map((entry) => entry.id)).toEqual([1, 2])
    const appendOnly = { ...createDefaultMusicLibraryFilter(), hasAppend: true }
    expect(filterMusicEntries(entries, appendOnly).map((entry) => entry.id)).toEqual([1])
  })
})

describe("resolveMusicLevelBounds", () => {
  it("spans the lowest and highest known level", () => {
    expect(resolveMusicLevelBounds(ENTRIES)).toEqual({ min: 5, max: 30 })
  })

  it("returns null when no level is known", () => {
    expect(resolveMusicLevelBounds([makeEntry({ difficulties: { easy: { playLevel: null, totalNoteCount: 1 } } })])).toBeNull()
    expect(resolveMusicLevelBounds([])).toBeNull()
  })
})

describe("filterMusicEntries character scopes", () => {
  const context = {
    eventBoxes: new Map([
      [1, { eventId: 10, characterId: 5, boxNumber: 2 }],
    ]),
    vocalCharacters: new Map([
      [2, { vocalCharacterIds: new Set([5]), anotherVocalCharacterIds: new Set([9]) }],
      [3, { vocalCharacterIds: new Set([9]), anotherVocalCharacterIds: new Set([5]) }],
    ]),
  }

  it("matches box, vocal and another vocal songs with the any scope", () => {
    const filter = { ...createDefaultMusicLibraryFilter(), characterIds: [5] }
    expect(filterMusicEntries(ENTRIES, filter, context).map((entry) => entry.id)).toEqual([1, 2, 3])
  })

  it("restricts to box songs", () => {
    const filter = {
      ...createDefaultMusicLibraryFilter(),
      characterIds: [5],
      characterScope: "box" as const,
    }
    expect(filterMusicEntries(ENTRIES, filter, context).map((entry) => entry.id)).toEqual([1])
  })

  it("restricts to vocal versions", () => {
    const filter = {
      ...createDefaultMusicLibraryFilter(),
      characterIds: [5],
      characterScope: "vocal" as const,
    }
    expect(filterMusicEntries(ENTRIES, filter, context).map((entry) => entry.id)).toEqual([2])
  })

  it("restricts to another vocal versions", () => {
    const filter = {
      ...createDefaultMusicLibraryFilter(),
      characterIds: [5],
      characterScope: "anotherVocal" as const,
    }
    expect(filterMusicEntries(ENTRIES, filter, context).map((entry) => entry.id)).toEqual([3])
  })

  it("matches nothing for a character without songs and everything without a character", () => {
    const filter = { ...createDefaultMusicLibraryFilter(), characterIds: [42] }
    expect(filterMusicEntries(ENTRIES, filter, context)).toEqual([])
    expect(filterMusicEntries(ENTRIES, createDefaultMusicLibraryFilter(), context)).toHaveLength(3)
  })

  it("matches nothing when the lookup context is missing", () => {
    const filter = { ...createDefaultMusicLibraryFilter(), characterIds: [5] }
    expect(filterMusicEntries(ENTRIES, filter)).toEqual([])
  })
})

describe("sortMusicEntries", () => {
  it("sorts by published time in both directions", () => {
    expect(sortMusicEntries(ENTRIES, "publishedAt", "asc", null).map((entry) => entry.id)).toEqual([1, 2, 3])
    expect(sortMusicEntries(ENTRIES, "publishedAt", "desc", null).map((entry) => entry.id)).toEqual([3, 2, 1])
  })

  it("sorts by level of the selected difficulty, keeping missing values last", () => {
    expect(sortMusicEntries(ENTRIES, "level", "asc", "master").map((entry) => entry.id)).toEqual([1, 2, 3])
    expect(sortMusicEntries(ENTRIES, "level", "desc", "master").map((entry) => entry.id)).toEqual([2, 1, 3])
  })

  it("falls back to master difficulty when none is selected", () => {
    expect(sortMusicEntries(ENTRIES, "noteCount", "asc", null).map((entry) => entry.id)).toEqual([1, 2, 3])
  })

  it("sorts by title", () => {
    const ids = sortMusicEntries(ENTRIES, "title", "asc", null).map((entry) => entry.id)
    expect(ids).toEqual([3, 2, 1])
  })

  it("does not mutate the input", () => {
    const input = [...ENTRIES]
    sortMusicEntries(input, "publishedAt", "desc", null)
    expect(input.map((entry) => entry.id)).toEqual([1, 2, 3])
  })
})

describe("option helpers", () => {
  it("lists sorted unique tags", () => {
    expect(listMusicTagOptions(ENTRIES)).toEqual(["street", "vocaloid"])
  })

  it("keeps known tags first in canonical order and appends extras from the data", () => {
    expect(listMusicTagOptions(ENTRIES, ["vocaloid", "world_link"])).toEqual([
      "vocaloid",
      "world_link",
      "street",
    ])
  })

  it("lists years in descending order", () => {
    expect(listMusicYearOptions(ENTRIES)).toEqual([2021, 2020])
  })

  it("lists MV categories present in the data, known ones first", () => {
    const entries = [
      makeEntry({ id: 1, categories: ["image", "zz_custom"] }),
      makeEntry({ id: 2, categories: ["mv"] }),
    ]
    expect(listMusicCategoryOptions(entries, ["mv", "mv_2d", "image"])).toEqual(["mv", "image", "zz_custom"])
    expect(listMusicCategoryOptions(ENTRIES, ["mv"])).toEqual([])
  })

  it("resolves published year in UTC", () => {
    expect(getMusicPublishedYear(Date.UTC(2022, 0, 1))).toBe(2022)
    expect(getMusicPublishedYear(null)).toBeNull()
  })
})

describe("unreleased helpers", () => {
  const now = Date.UTC(2024, 5, 1)

  it("flags entries published in the future, treating missing timestamps as released", () => {
    expect(isMusicEntryUnreleased(makeEntry({ publishedAt: now + 1000 }), now)).toBe(true)
    expect(isMusicEntryUnreleased(makeEntry({ publishedAt: now }), now)).toBe(false)
    expect(isMusicEntryUnreleased(makeEntry({ publishedAt: now - 1000 }), now)).toBe(false)
    expect(isMusicEntryUnreleased(makeEntry({ publishedAt: null }), now)).toBe(false)
  })

  it("excludes unreleased entries without mutating the input", () => {
    const input = [
      makeEntry({ id: 1, publishedAt: now - 1000 }),
      makeEntry({ id: 2, publishedAt: now + 1000 }),
      makeEntry({ id: 3, publishedAt: null }),
    ]
    expect(excludeUnreleasedMusicEntries(input, now).map((entry) => entry.id)).toEqual([1, 3])
    expect(input.map((entry) => entry.id)).toEqual([1, 2, 3])
  })
})
