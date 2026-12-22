import { describe, expect, it } from "bun:test"
import { parseWorldBloomTurn, pickDefaultDeckAccountKey } from "./recommend-form-utils"

describe("parseWorldBloomTurn", () => {
  it("accepts turns 1 to 3", () => {
    expect(parseWorldBloomTurn("1")).toBe(1)
    expect(parseWorldBloomTurn("3")).toBe(3)
  })

  it("rejects missing, fractional and out-of-range values", () => {
    expect(parseWorldBloomTurn(null)).toBeNull()
    expect(parseWorldBloomTurn("")).toBeNull()
    expect(parseWorldBloomTurn("1.5")).toBeNull()
    expect(parseWorldBloomTurn("4")).toBeNull()
  })
})

describe("pickDefaultDeckAccountKey", () => {
  it("prefers the default account, then the first one", () => {
    expect(pickDefaultDeckAccountKey([{ key: "a", isDefault: false }, { key: "b", isDefault: true }])).toBe("b")
    expect(pickDefaultDeckAccountKey([{ key: "a", isDefault: false }, { key: "b", isDefault: false }])).toBe("a")
    expect(pickDefaultDeckAccountKey([])).toBe("")
  })
})
