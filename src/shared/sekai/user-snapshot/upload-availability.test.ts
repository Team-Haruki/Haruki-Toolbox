import { beforeEach, describe, expect, test } from "bun:test"
import {
  isUploadedDataKnownMissing,
  markUploadedDataAvailable,
  markUploadedDataMissing,
  resetUploadedDataAvailability,
} from "./upload-availability"

describe("uploaded data availability", () => {
  beforeEach(() => {
    resetUploadedDataAvailability()
  })

  test("remembers a missing upload per account until a fetch succeeds", () => {
    expect(isUploadedDataKnownMissing("jp", "123", "suite")).toBe(false)
    markUploadedDataMissing("jp", "123", "suite")
    expect(isUploadedDataKnownMissing("jp", "123", "suite")).toBe(true)
    expect(isUploadedDataKnownMissing("jp", 123, "suite")).toBe(true)
    // Other accounts are untouched.
    expect(isUploadedDataKnownMissing("cn", "123", "suite")).toBe(false)
    markUploadedDataAvailable("jp", "123", "suite")
    expect(isUploadedDataKnownMissing("jp", "123", "suite")).toBe(false)
  })

  test("reset drops one account, one server, or everything", () => {
    markUploadedDataMissing("jp", "1", "suite")
    markUploadedDataMissing("jp", "2", "suite")
    markUploadedDataMissing("cn", "1", "suite")

    resetUploadedDataAvailability("jp", 1)
    expect(isUploadedDataKnownMissing("jp", "1", "suite")).toBe(false)
    expect(isUploadedDataKnownMissing("jp", "2", "suite")).toBe(true)
    expect(isUploadedDataKnownMissing("cn", "1", "suite")).toBe(true)

    resetUploadedDataAvailability("jp")
    expect(isUploadedDataKnownMissing("jp", "2", "suite")).toBe(false)
    expect(isUploadedDataKnownMissing("cn", "1", "suite")).toBe(true)

    resetUploadedDataAvailability()
    expect(isUploadedDataKnownMissing("cn", "1", "suite")).toBe(false)
  })

  test("never flags an unselected account", () => {
    markUploadedDataMissing("jp", "", "suite")
    expect(isUploadedDataKnownMissing(null, null, "suite")).toBe(false)
    expect(isUploadedDataKnownMissing("jp", "", "suite")).toBe(false)
  })
})
