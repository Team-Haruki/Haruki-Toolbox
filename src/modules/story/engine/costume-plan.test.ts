import { describe, expect, test } from "bun:test"
import { castAt, costumesAhead } from "./costume-plan"
import { episode } from "./costume-fixtures"

describe("costumesAhead", () => {
  test("the stage comes first, then the next to enter, up to the limit", () => {
    const scn = episode({ first: ["miku"] }, ["show", "rin"], ["show", "len"], ["show", "luka"])
    expect(costumesAhead(scn, 0, 3).map((use) => use.costume)).toEqual(["miku-1", "rin-1", "len-1"])
    expect(costumesAhead(scn, 2, 3).map((use) => use.costume)).toEqual(["miku-1", "rin-1", "len-1"])
  })

  test("everyone on the stage counts, also past the limit", () => {
    const scn = episode({ first: ["miku", "rin", "len"] }, ["talk"])
    expect(costumesAhead(scn, 0, 2)).toHaveLength(3)
  })

  test("a character who left counts again before the next entrance, which names no costume", () => {
    const scn = episode({ first: ["miku", "rin"] }, ["hide", "miku"], ["talk"], ["show", "len"], ["show", "miku", ""])
    expect(costumesAhead(scn, 1, 2).map((use) => use.costume)).toEqual(["rin-1", "len-1"])
    expect(costumesAhead(scn, 1, 3).map((use) => use.costume)).toEqual(["rin-1", "len-1", "miku-1"])
  })

  test("a change of costume is another costume of the same character", () => {
    const scn = episode({ first: ["miku"] }, ["show", "miku", "miku-2"], ["talk"])
    expect(costumesAhead(scn, 0, 4).map((use) => use.costume)).toEqual(["miku-1", "miku-2"])
    expect(costumesAhead(scn, 1, 4).map((use) => use.costume)).toEqual(["miku-2"])
  })
})

describe("castAt", () => {
  test("a hidden character keeps the last pose and costume", () => {
    const scn = episode({ first: ["miku"] }, ["pose", "miku", "wave"], ["hide", "miku"], ["talk"])
    expect([...castAt(scn, 0).values()]).toMatchObject([{ costume: "miku-1", motion: "stand", visible: true }])
    expect([...castAt(scn, 2).values()]).toMatchObject([{ costume: "miku-1", motion: "wave", visible: false }])
  })
})
