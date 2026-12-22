import { beforeAll, describe, expect, it } from "bun:test"
import { buildSearchVariants, matchesCommandSearch, preloadSearchPinyin } from "./search-match"

// The pinyin dictionary is a lazy chunk in production; load it up front so
// CJK expectations below are deterministic.
beforeAll(() => preloadSearchPinyin())

describe("command search", () => {
  it("matches plain, compact, and id-prefixed queries", () => {
    const parts = ["74", "#74", "Tell Your World"]

    expect(matchesCommandSearch(parts, "tell world")).toBe(true)
    expect(matchesCommandSearch(parts, "#74")).toBe(true)
    expect(matchesCommandSearch(parts, "ID 74")).toBe(true)
    expect(matchesCommandSearch(parts, "id74")).toBe(true)
  })

  it("matches pinyin and pinyin initials for CJK labels", () => {
    const parts = ["星界"]

    expect(matchesCommandSearch(parts, "xingjie")).toBe(true)
    expect(matchesCommandSearch(parts, "xing jie")).toBe(true)
    expect(matchesCommandSearch(parts, "xj")).toBe(true)
  })

  it("matches romaji generated from kana pronunciation keywords", () => {
    const parts = ["ロキ", "ろき", "はつねみくのしょうしつ"]

    expect(matchesCommandSearch(parts, "roki")).toBe(true)
    expect(matchesCommandSearch(parts, "hatsunemiku")).toBe(true)
    expect(matchesCommandSearch(parts, "shoshitsu")).toBe(true)
  })

  it("keeps long-vowel variants searchable", () => {
    expect(buildSearchVariants("わーるど")).toContain("waarudo")
    expect(matchesCommandSearch(["わーるど"], "warudo")).toBe(true)
  })

  it("matches mixed Japanese title keywords and common romaji spellings", () => {
    const parts = ["独りんぼエンヴィー", "ひとりんぼえんヴぃー"]

    expect(matchesCommandSearch(parts, "独")).toBe(true)
    expect(matchesCommandSearch(parts, "hitorinbo")).toBe(true)
    expect(matchesCommandSearch(parts, "envy")).toBe(true)
  })
})

describe("matchesCommandSearch with a blank search", () => {
  it("matches every row", () => {
    expect(matchesCommandSearch(["组卡推荐"], "")).toBe(true)
    expect(matchesCommandSearch([], "  ")).toBe(true)
  })
})
