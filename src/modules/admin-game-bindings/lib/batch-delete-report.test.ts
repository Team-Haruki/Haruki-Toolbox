import { describe, expect, it } from "bun:test"
import { buildBatchDeleteReport } from "./batch-delete-report"

const t = (key: string, params?: Record<string, unknown>) =>
  params ? `${key.replace("adminGameBindings.batchReport.", "")}(${Object.values(params).join(",")})` : key.replace("adminGameBindings.batchReport.", "")
const serverLabel = (server: string) => `server ${server}`

describe("buildBatchDeleteReport", () => {
  it("has nothing to report when every binding was removed", () => {
    expect(buildBatchDeleteReport({ succeeded: 3, failed: [], incomplete: [] }, serverLabel, t)).toBeNull()
  })

  it("names every binding that is still there and why", () => {
    const report = buildBatchDeleteReport({
      succeeded: 1,
      failed: [
        { server: "jp", gameUserId: "1", success: false, code: "binding_not_found", message: "binding not found" },
        { server: "cn", gameUserId: "2", success: false, code: "permission_denied", message: "insufficient permissions" },
        { server: "tw", gameUserId: "3", success: false, code: "delete_binding_failed", message: "failed to delete binding" },
      ],
      incomplete: [],
    }, serverLabel, t)
    expect(report).toEqual({
      title: "title",
      succeeded: 1,
      failed: 3,
      incomplete: 0,
      problems: [
        { key: "jp:1", name: "server jp", id: "1", reason: "notFound" },
        { key: "cn:2", name: "server cn", id: "2", reason: "permissionDenied" },
        { key: "tw:3", name: "server tw", id: "3", reason: "failedWithDetail(failed to delete binding)" },
      ],
    })
  })
})
