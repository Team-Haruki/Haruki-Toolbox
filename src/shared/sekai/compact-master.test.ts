import { describe, expect, it } from "bun:test"
import { loadSekaiMasterDownload, restoreCompactCatalog, restoreCompactTable } from "./compact-master"
import type { SekaiMasterVersionInfo } from "./types"

const manifest: SekaiMasterVersionInfo = {
  dataVersion: "1", cdnVersion: null, contentHash: "version",
  files: {
    cards: "original", compactCards: "small", gachas: "gacha", compactGachas: "small-gacha",
    costume3ds: "costume", compactCostume3ds: "small-costume",
  },
}

/** Both downloads by one function, told apart by the name of the file. */
const from = (fetchFile: (name: string) => Promise<unknown>) => ({ original: fetchFile, compact: fetchFile })

describe("compact catalog downloads", () => {
  it("decodes both catalogs, preserving all fields and enum values", async () => {
    for (const [region, name, field, compact] of [
      ["jp", "cards", "cardParameters", "compactCards"],
      ["jp", "gachas", "gachaDetails", "compactGachas"],
      ["en", "cards", "cardParameters", "compactCards"],
      ["en", "gachas", "gachaDetails", "compactGachas"],
    ] as const) {
      const calls: string[] = []
      const source = [{ id: 4, extra: [null, { x: 1 }], [field]: {
        id: [1, 2, 3], kind: [0, 1, null], wish: [0, 0, 1],
        __ENUM__: { kind: ["param1", "param2"], wish: [false, true] },
      } }]
      const actual = await loadSekaiMasterDownload(region, name, manifest, from(async (file) => {
        calls.push(file)
        return source
      }))
      expect(calls).toEqual([compact])
      expect(actual).toEqual([{ id: 4, extra: [null, { x: 1 }], [field]: [
        { id: 1, kind: "param1", wish: false },
        { id: 2, kind: "param2", wish: false },
        { id: 3, kind: null, wish: true },
      ] }])
      expect(Array.isArray(source[0]?.[field])).toBe(false)
    }
  })

  it("uses originals for other regions, other files and manifests without the export", async () => {
    for (const [region, name, version] of [
      ["cn", "cards", manifest], ["tw", "gachas", manifest], ["kr", "costume3ds", manifest],
      ["jp", "events", manifest], ["jp", "cards.json", { ...manifest, files: {} }],
      ["jp", "gachas", { ...manifest, files: { gachas: "original" } }],
    ] as const) {
      const calls: string[] = []
      const original = [{ id: 1 }]
      expect(await loadSekaiMasterDownload(region, name, version, from(async (file) => {
        calls.push(file)
        return original
      }))).toBe(original)
      expect(calls).toEqual([name.replace(".json", "")])
    }
  })

  it("falls back on a failed download or invalid compact data and propagates original failures", async () => {
    for (const invalid of [null, [null], [{ cardParameters: { id: [1, 2], power: [1], __ENUM__: {} } }],
      [{ cardParameters: { id: [2], __ENUM__: { id: [1] } } }], new Error("404")]) {
      const calls: string[] = []
      const original = [{ id: 8 }]
      const result = await loadSekaiMasterDownload("jp", "cards", manifest, from(async (file) => {
        calls.push(file)
        if (file === "cards") return original
        if (invalid instanceof Error) throw invalid
        return invalid
      }))
      expect(calls).toEqual(["compactCards", "cards"])
      expect(result).toBe(original)
    }
    await expect(loadSekaiMasterDownload("jp", "cards", manifest, from(async () => {
      throw new Error("offline")
    }))).rejects.toThrow("offline")
  })

  it("preserves unchanged arrays, absent fields, nulls, and empty catalogs", () => {
    const rows = [{ cardParameters: [] }, { id: 1 }, { cardParameters: null },
      { cardParameters: [{ x: 1 }, {}] }, { cardParameters: { param1: [5, 10] } }]
    expect(restoreCompactCatalog(rows, "cardParameters")).toEqual(rows)
    expect(restoreCompactCatalog([], "cardParameters")).toEqual([])
  })

  it("rejects malformed column and enum shapes", () => {
    for (const value of [{ __ENUM__: {} }, { x: 1, __ENUM__: {} }, { x: [1], __ENUM__: [] },
      { x: [1], __ENUM__: { x: "bad" } }, { x: [0.5], __ENUM__: { x: [1] } },
      { x: [-1], __ENUM__: { x: [1] } }, { x: ["0"], __ENUM__: { x: [1] } }]) {
      expect(() => restoreCompactCatalog([{ cardParameters: value }], "cardParameters")).toThrow()
    }
  })

  it("retains special own field names without changing object prototypes", () => {
    const columns: unknown = JSON.parse('{"__proto__":[{"x":1}],"constructor":[2],"__ENUM__":{}}')
    const result = restoreCompactCatalog([{ cardParameters: columns }], "cardParameters") as Array<{ cardParameters: object[] }>
    expect(JSON.stringify(result)).toBe('[{"cardParameters":[{"__proto__":{"x":1},"constructor":2}]}]')
    expect(Object.getPrototypeOf(result[0]?.cardParameters[0])).toBe(Object.prototype)
  })
})

describe("a table in columns as a whole", () => {
  const rows = [
    { id: 1, type: "default", name: "A" },
    { id: 2, type: "default", name: null },
    { id: 3, type: "rare" },
  ]
  const table = {
    __ENUM__: { type: ["default", "rare"], name: ["A", null] },
    __OPTIONAL__: { name: true },
    id: [1, 2, 3], type: [0, 0, 1], name: [0, 1, null],
  }

  it("is downloaded for the original where the server's manifest lists it", async () => {
    for (const region of ["jp", "en"] as const) {
      const calls: string[] = []
      expect(await loadSekaiMasterDownload(region, "costume3ds.json", manifest, from(async (file) => {
        calls.push(file)
        return table
      }))).toStrictEqual(rows)
      expect(calls).toEqual(["compactCostume3ds"])
    }
  })

  it("tells a field a row does not have from an empty one", () => {
    expect(restoreCompactTable(table)).toStrictEqual(rows)
    expect(restoreCompactTable({ __ENUM__: {}, __OPTIONAL__: { b: true }, a: [null, 1], b: [null, 2] }))
      .toStrictEqual([{ a: null }, { a: 1, b: 2 }])
  })

  it("keeps every null of a table the game sent, which marks no column", () => {
    expect(restoreCompactTable({ __ENUM__: { kind: ["x"] }, id: [1, 2], kind: [0, null] }))
      .toStrictEqual([{ id: 1, kind: "x" }, { id: 2, kind: null }])
  })

  it("adds up the columns written as differences", () => {
    expect(restoreCompactTable({ __ENUM__: { type: ["a"] }, __DELTA__: { id: true, seq: true }, id: [101, 1, 898, -500], seq: [-3, 0, 5, 1], type: [0, 0, 0, null] }))
      .toStrictEqual([{ id: 101, seq: -3, type: "a" }, { id: 102, seq: -3, type: "a" }, { id: 1000, seq: 2, type: "a" }, { id: 500, seq: 3, type: null }])
    expect(restoreCompactTable({ __ENUM__: {}, __DELTA__: { id: true }, id: [] })).toEqual([])
  })

  it("rejects differences that are no safe integers, and a column that is also something else", () => {
    for (const id of [[1, null], [1, 0.5], [1, "2"], [null, 1], [Number.MAX_SAFE_INTEGER, 1], ["1"], "12", undefined]) {
      expect(() => restoreCompactTable({ __ENUM__: {}, __DELTA__: { id: true }, id })).toThrow()
    }
    const columns = { __ENUM__: {}, id: [1, 1] }
    for (const notes of [{ __DELTA__: ["id"] }, { __DELTA__: { other: true } }, { __DELTA__: { id: true }, __OPTIONAL__: { id: true } },
      { __DELTA__: { id: true }, __ENUM__: { id: [5, 6] } }]) {
      expect(() => restoreCompactTable({ ...columns, ...notes })).toThrow()
    }
  })

  it("gives way to the original when it is in another shape", async () => {
    for (const invalid of [rows, [], null, {}, { id: [1] }, { ...table, __OPTIONAL__: ["name"] }, { ...table, id: [1, 2] },
      { ...table, type: [0, 0, 2] }, { ...table, name: "A" }]) {
      const calls: string[] = []
      expect(await loadSekaiMasterDownload("jp", "costume3ds", manifest, from(async (file) => {
        calls.push(file)
        return file === "costume3ds" ? rows : invalid
      }))).toBe(rows)
      expect(calls).toEqual(["compactCostume3ds", "costume3ds"])
    }
  })
})
