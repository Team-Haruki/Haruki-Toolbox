import { describe, expect, it } from "bun:test"
import { findJsonError } from "./json-text"

function at(text: string): string | null {
  const error = findJsonError(text)
  return error && `${error.line}:${error.column}`
}

describe("findJsonError", () => {
  it("points at the first character that does not fit", () => {
    expect(at('{\n  "a": 1\n  "b": 2\n}')).toBe("3:3")
    expect(at('{\n  "a": 1,\n}')).toBe("3:1")
    expect(at('{\n  "a": tru\n}')).toBe("2:8")
    expect(at("{\n  a: 1\n}")).toBe("2:3")
    expect(at('{ "a": "one\n" }')).toBe("1:8")
    expect(at('{ "a": 1 } x')).toBe("1:12")
    expect(at('{ "a": [1, 2 }')).toBe("1:14")
    expect(at("")).toBe("1:1")
    expect(at('{ "a": 1')).toBe("1:9")
  })

  it("agrees with JSON.parse on every one-character damage to a document", () => {
    const text = JSON.stringify({ a: [1, -2.5e3, true, null], "b\u00e9\n": { c: "x\\y", d: [] }, e: {} }, null, 2)
    expect(findJsonError(text)).toBeNull()
    const valid = (candidate: string) => {
      try {
        JSON.parse(candidate)
        return true
      } catch {
        return false
      }
    }
    for (let index = 0; index < text.length; index += 1) {
      for (const replacement of ["", ",", '"', "}", "0", "\\", " ", "-", "e", "\t"]) {
        const candidate = text.slice(0, index) + replacement + text.slice(index + 1)
        expect(`${candidate}: ${findJsonError(candidate) === null}`).toBe(`${candidate}: ${valid(candidate)}`)
      }
    }
  })
})
