import { describe, expect, it } from "bun:test"
import {
  findLyricPosition,
  lyricSourceLabel,
  lyricsFileName,
  lyricsFollowAudio,
  parseLyricsManifest,
  parseSongLyrics,
  type LyricLine,
} from "./lyrics"

describe("parseLyricsManifest", () => {
  it("reads song hashes and drops what cannot be a file name", () => {
    const manifest = parseLyricsManifest({
      v: 1,
      songs: { "1": "c6436ade8d7fbfcc", "2": "../../etc", "x": "abcdef0123456789", "3": 7, "-4": "abcdef0123456789" },
    })
    expect([...(manifest ?? [])]).toEqual([[1, "c6436ade8d7fbfcc"]])
  })

  it("is null for anything else", () => {
    expect(parseLyricsManifest(null)).toBeNull()
    expect(parseLyricsManifest({ songs: [] })).toBeNull()
    expect(parseLyricsManifest("<html>")).toBeNull()
  })

  it("names a song file", () => {
    expect(lyricsFileName(10, "0ceb626c871894be")).toBe("10.0ceb626c871894be.json")
  })
})

describe("parseSongLyrics: bilingual_json", () => {
  const raw = {
    musicId: 10,
    duration: 142,
    format: "bilingual_json",
    lines: [
      { start: 14.5, end: 18, text: "届くようなメロディ　奏でるよ", translation: "内心深处的旋律" },
      { start: 10.9, end: 14.4, text: " ハッピーシンセサイザ ", translation: "" },
      { start: "soon", text: "broken" },
      { start: 20, text: "" },
      { start: 30, end: 29, text: "ends before it starts" },
    ],
    credits: { translation: "雪莹ちゃん" },
    sources: [
      ["https://www.sekaipedia.org/wiki/Happy_Synthesizer?oldid=330374", "CC BY-SA 4.0", "https://creativecommons.org/licenses/by-sa/4.0/"],
      ["javascript:alert(1)", "none", "javascript:alert(2)"],
      ["https://example.org/a", "", "ftp://example.org"],
    ],
  }

  it("keeps usable lines, sorted, with empty translations as none", () => {
    const lyrics = parseSongLyrics(raw)
    expect(lyrics?.lines).toEqual([
      { start: 10.9, end: 14.4, text: "ハッピーシンセサイザ", translation: null },
      { start: 14.5, end: 18, text: "届くようなメロディ　奏でるよ", translation: "内心深处的旋律" },
      { start: 30, end: 36, text: "ends before it starts", translation: null },
    ])
    expect(lyrics?.hasTranslation).toBe(true)
    expect(lyrics?.duration).toBe(142)
    expect(lyrics?.translator).toBe("雪莹ちゃん")
  })

  it("lets only http(s) links through", () => {
    expect(parseSongLyrics(raw)?.sources).toEqual([
      {
        url: "https://www.sekaipedia.org/wiki/Happy_Synthesizer?oldid=330374",
        license: "CC BY-SA 4.0",
        licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
      },
      { url: "https://example.org/a", license: "", licenseUrl: null },
    ])
  })

  it("is null without a usable line", () => {
    expect(parseSongLyrics({ format: "bilingual_json", lines: [{ text: "no time" }] })).toBeNull()
    expect(parseSongLyrics({ format: "bilingual_json" })).toBeNull()
    expect(parseSongLyrics("nope")).toBeNull()
  })
})

describe("parseSongLyrics: lrc", () => {
  const raw = {
    musicId: 1,
    duration: 132.2,
    format: "lrc",
    lrc: [
      "[ti:Tell Your World]",
      "[offset:0]",
      "[00:20.592]形のない気持ち忘れないように",
      "[00:27.061]決まりきったレイアウトを消した",
      "[00:33.251]",
      "[01:00.527]君に伝えたい言葉",
    ].join("\n"),
    translationLrc: [
      "[ti:Tell Your World]",
      "[00:20.592]为了不遗忘那无形的心意",
      "[01:00.527]想要向你传达的话语",
    ].join("\n"),
    wordLines: [
      { cueStart: 20.592, text: "形のない気持ち忘れないように", start: 20.592375, end: 26.331375, words: [] },
      { cueStart: 27.061, text: "another line's words", start: 1, end: 2, words: [] },
    ],
    lineTimings: [
      { cueStart: 20.592, text: "形のない気持ち忘れないように", start: 20.5, end: 25 },
      { cueStart: 60.527, text: "君に伝えたい言葉", start: 60.6, end: 63 },
    ],
    credits: {},
    sources: [],
  }

  it("joins translations by tag time and spans by tag time and text", () => {
    expect(parseSongLyrics(raw)?.lines).toEqual([
      // The word table wins over the reviewed line span.
      { start: 20.592375, end: 26.331375, text: "形のない気持ち忘れないように", translation: "为了不遗忘那无形的心意" },
      // No span: it runs to the next tag, here a wordless break.
      { start: 27.061, end: 33.251, text: "決まりきったレイアウトを消した", translation: null },
      { start: 60.6, end: 63, text: "君に伝えたい言葉", translation: "想要向你传达的话语" },
    ])
  })

  it("gives the last line a length when nothing ends it", () => {
    const lyrics = parseSongLyrics({ format: "lrc", lrc: "[00:05.000]only line", translationLrc: "" })
    expect(lyrics?.lines).toEqual([{ start: 5, end: 11, text: "only line", translation: null }])
    expect(lyrics?.hasTranslation).toBe(false)
    expect(lyrics?.translator).toBeNull()
    expect(lyrics?.duration).toBeNull()
  })

  it("reads several tags on one line", () => {
    const lyrics = parseSongLyrics({ format: "lrc", lrc: "[00:05.000][00:40.000]refrain\n[00:10.000]verse" })
    expect(lyrics?.lines.map((line) => [line.start, line.text])).toEqual([[5, "refrain"], [10, "verse"], [40, "refrain"]])
  })
})

describe("findLyricPosition", () => {
  const lines: LyricLine[] = [
    { start: 10, end: 14, text: "a", translation: null },
    { start: 15, end: 22, text: "b", translation: null },
    { start: 18, end: 20, text: "c", translation: null },
    { start: 30, end: 34, text: "d", translation: null },
  ]

  it("has nothing before the first line", () => {
    expect(findLyricPosition(lines, 3)).toEqual({ current: -1, active: [] })
  })

  it("lights the line being sung", () => {
    expect(findLyricPosition(lines, 10)).toEqual({ current: 0, active: [0] })
    expect(findLyricPosition(lines, 13.9)).toEqual({ current: 0, active: [0] })
  })

  it("keeps its place but lights nothing during a break", () => {
    expect(findLyricPosition(lines, 14.5)).toEqual({ current: 0, active: [] })
    expect(findLyricPosition(lines, 25)).toEqual({ current: 2, active: [] })
  })

  it("lights overlapping parts together", () => {
    expect(findLyricPosition(lines, 19)).toEqual({ current: 2, active: [1, 2] })
    expect(findLyricPosition(lines, 21)).toEqual({ current: 2, active: [1] })
  })

  it("stays on the last line after it", () => {
    expect(findLyricPosition(lines, 99)).toEqual({ current: 3, active: [] })
  })

  it("copes with no lines and a broken clock", () => {
    expect(findLyricPosition([], 5)).toEqual({ current: -1, active: [] })
    expect(findLyricPosition(lines, Number.NaN)).toEqual({ current: -1, active: [] })
  })
})

describe("lyricsFollowAudio", () => {
  it("accepts a small difference and an unknown length", () => {
    expect(lyricsFollowAudio(125.4, 127.9)).toBe(true)
    expect(lyricsFollowAudio(null, 120)).toBe(true)
    expect(lyricsFollowAudio(120, null)).toBe(true)
  })

  it("rejects another cut", () => {
    expect(lyricsFollowAudio(125, 240)).toBe(false)
  })
})

describe("lyricSourceLabel", () => {
  it("shows the site", () => {
    expect(lyricSourceLabel("https://www.sekaipedia.org/wiki/X?oldid=1")).toBe("sekaipedia.org")
    expect(lyricSourceLabel("not a url")).toBe("not a url")
  })
})
