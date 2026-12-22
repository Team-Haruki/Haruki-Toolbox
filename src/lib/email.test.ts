import { describe, expect, test } from "bun:test"
import { confirmedEmail, describeEmail, isValidEmail } from "./email"

describe("the address of an account", () => {
  test("is empty while the backend only keeps a stand-in for it", () => {
    expect(confirmedEmail("user@example.com")).toBe("user@example.com")
    expect(confirmedEmail("8532000000@unconfirmed.invalid")).toBe("")
    expect(confirmedEmail(" 8532000000@UNCONFIRMED.invalid ")).toBe("")
    expect(confirmedEmail("user@unconfirmed.invalid.example")).toBe("user@unconfirmed.invalid.example")
    expect(confirmedEmail("")).toBe("")
    expect(confirmedEmail(undefined)).toBe("")
  })

  test("says that there is none instead of showing the stand-in", () => {
    const t = (key: string) => key
    expect(describeEmail("user@example.com", t)).toBe("user@example.com")
    expect(describeEmail("8532000000@unconfirmed.invalid", t)).toBe("common.noConfirmedEmail")
    expect(describeEmail(null, t)).toBe("common.noConfirmedEmail")
  })
})

describe("isValidEmail", () => {
  test("accepts ordinary addresses and trims whitespace", () => {
    expect(isValidEmail("user@example.com")).toBe(true)
    expect(isValidEmail("  first.last+tag@sub.example.co.jp ")).toBe(true)
  })

  test("rejects empty, missing parts and spaces", () => {
    expect(isValidEmail("")).toBe(false)
    expect(isValidEmail("   ")).toBe(false)
    expect(isValidEmail("user")).toBe(false)
    expect(isValidEmail("user@")).toBe(false)
    expect(isValidEmail("@example.com")).toBe(false)
    expect(isValidEmail("user@example")).toBe(false)
    expect(isValidEmail("us er@example.com")).toBe(false)
    expect(isValidEmail(`${"a".repeat(250)}@example.com`)).toBe(false)
  })
})
