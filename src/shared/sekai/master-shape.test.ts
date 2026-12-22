import { describe, expect, test } from "bun:test"
import { findUncoveredFields, MasterShapeError, requireMasterRows, requireReadableRows } from "./master-shape"

test("a master file is a list", () => {
  expect(requireMasterRows("events", [])).toEqual([])
  for (const data of [{ data: [] }, null, "events", undefined]) {
    expect(() => requireMasterRows("events", data)).toThrow(MasterShapeError)
  }
})

describe("requireReadableRows", () => {
  const rows = Array.from({ length: 100 }, (_, index) => ({ id: index + 1 }))

  test("accepts an absent or empty file and a few odd rows", () => {
    expect(() => {
      requireReadableRows("cards", undefined, 0)
      requireReadableRows("cards", [], 0)
      requireReadableRows("cards", rows, 97)
    }).not.toThrow()
  })

  test("fails when next to nothing is readable", () => {
    expect(() => requireReadableRows("cards", rows, 3)).toThrow("cards: only 3 of 100 rows are readable")
    expect(() => requireReadableRows("cards", { rows }, 0)).toThrow("cards is not a list")
  })
})

test("a field that no row has any more is named", () => {
  type Song = { id: number; tags: string[]; categories: string[] }
  const songs = Array.from({ length: 60 }, (_, index): Song => ({ id: index + 1, tags: index === 0 ? ["idol"] : [], categories: [] }))
  const fields = { tags: (song: Song) => song.tags.length > 0, categories: (song: Song) => song.categories.length > 0 }
  expect(findUncoveredFields(songs, fields)).toEqual(["categories"])
  // Too few rows to say so.
  expect(findUncoveredFields(songs.slice(0, 10), fields)).toEqual([])
})
