import { describe, expect, it } from "bun:test"
import { isBatchComplete, readBatchOutcome } from "./batch-result"
import { isUnexpectedPayloadError } from "./unexpected-payload"

const PATH = "/api/admin/users/batch-ban"

describe("readBatchOutcome", () => {
  it("counts a batch that went through for every item", () => {
    const outcome = readBatchOutcome({
      total: 2,
      success: 2,
      failed: 0,
      results: [{ userId: "1", success: true }, { userId: "2", success: true }],
    }, PATH)
    expect(outcome).toEqual({ succeeded: 2, failed: [], incomplete: [] })
    expect(isBatchComplete(outcome)).toBe(true)
  })

  it("keeps the failed items of a 200 response", () => {
    const failure = { userId: "2", success: false, code: "user_not_found", message: "user not found" }
    const outcome = readBatchOutcome({ total: 2, success: 1, failed: 1, results: [{ userId: "1", success: true }, failure] }, PATH)
    expect(outcome).toEqual({ succeeded: 1, failed: [failure], incomplete: [] })
    expect(isBatchComplete(outcome)).toBe(false)
  })

  // Batch ban counts such an item as a success; only its code and message say otherwise.
  it("does not count an item whose follow-up failed as a plain success", () => {
    const banned = { userId: "1", success: true, message: "user banned, but failed to clear user sessions" }
    const outcome = readBatchOutcome({ total: 1, success: 1, failed: 0, results: [banned] }, PATH)
    expect(outcome).toEqual({ succeeded: 0, failed: [], incomplete: [banned] })
    expect(isBatchComplete(outcome)).toBe(false)

    const coded = { userId: "1", success: true, code: "access_cleanup_failed" }
    expect(readBatchOutcome({ total: 1, success: 1, failed: 0, incomplete: 1, results: [coded] }, PATH).incomplete).toEqual([coded])
  })

  it("rejects a response that does not say what happened to the items", () => {
    for (const payload of [null, undefined, "success", { success: 2 }]) {
      let thrown: unknown
      try {
        readBatchOutcome(payload, PATH)
      } catch (error) {
        thrown = error
      }
      expect(isUnexpectedPayloadError(thrown)).toBe(true)
    }
  })
})
