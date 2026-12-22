import { describe, expect, test } from "bun:test"
import { asPositiveInteger, isRecord, parsePositiveInteger, readNumber } from "@/lib/record-utils"

test("isRecord takes objects, not lists or nothing", () => {
  expect(isRecord({})).toBe(true)
  for (const value of [[], null, undefined, "text", 1]) {
    expect(isRecord(value)).toBe(false)
  }
})

describe("positive integers", () => {
  test("neither reader takes zero, a fraction, a sign or something else", () => {
    for (const value of [0, -1, 1.5, Number.NaN, Number.POSITIVE_INFINITY, "", " ", "0", "-3", "2.5", "x", null, undefined, true, [5]]) {
      expect(asPositiveInteger(value)).toBeNull()
      expect(parsePositiveInteger(value)).toBeNull()
    }
  })

  test("only parsePositiveInteger takes the text of one", () => {
    expect([asPositiveInteger(7), parsePositiveInteger(7)]).toEqual([7, 7])
    expect([asPositiveInteger("7"), parsePositiveInteger("7")]).toEqual([null, 7])
  })
})

describe("readNumber", () => {
  test("goes on to the next key when one holds no number", () => {
    expect(readNumber({ total: "", total_count: "12" }, ["total", "total_count"])).toBe(12)
    expect(readNumber({ total: 0, total_count: 12 }, ["total", "total_count"])).toBe(0)
  })

  test("answers null when no key holds one", () => {
    expect(readNumber({ total: "many", other: null }, ["total", "other", "missing"])).toBeNull()
    expect(readNumber(null, ["total"])).toBeNull()
  })
})
