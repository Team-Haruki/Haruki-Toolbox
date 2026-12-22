import { describe, expect, it } from "bun:test"
import { clampOverrideInputs, readOverrideInputs } from "./override-inputs"

const maxOf = (id: number) => id <= 2 ? 10 : undefined

describe("override lists", () => {
  it("reads the filled-in rows and leaves the others out", () => {
    expect(readOverrideInputs({ 1: "5", 2: "", 3: "x", 4: "2.5", 5: "0" })).toEqual([{ id: 1, value: 5 }])
    expect(readOverrideInputs({ 1: "5", 2: "11", 3: "5" }, { maxOf })).toEqual([{ id: 1, value: 5 }])
    expect(readOverrideInputs({ 1: "0", 2: "" }, { min: 0, maxOf })).toEqual([{ id: 1, value: 0 }])
  })

  it("lowers what a region does not go up to and drops what it does not have", () => {
    expect(clampOverrideInputs({ 1: "5", 2: "60", 3: "5" }, { maxOf })).toEqual({ 1: "5", 2: "10" })
  })
})
