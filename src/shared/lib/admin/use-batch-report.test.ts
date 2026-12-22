import { beforeEach, expect, it, mock } from "bun:test"
import { effectScope } from "vue"
import type { AdminBatchReport } from "./batch-result"
import { useAdminBatchReport } from "./use-batch-report"

let warnings: string[] = []
const nothing = () => undefined
void mock.module("vue-sonner", () => ({
  toast: Object.assign(nothing, { error: nothing, success: nothing, info: nothing, warning: (title: string) => void warnings.push(title), dismiss: nothing }),
}))

const report: AdminBatchReport = { title: "2 users were left out", succeeded: 1, failed: 1, incomplete: 1, problems: [] }

beforeEach(() => {
  warnings = []
})

it("keeps the report on the page, and warns once the admin has left it", () => {
  const scope = effectScope()
  const { batchReport, setBatchReport } = scope.run(useAdminBatchReport)!
  setBatchReport(report)
  expect(batchReport.value).toEqual(report)
  expect(warnings).toEqual([])

  scope.stop()
  setBatchReport(null)
  expect(warnings).toEqual([])
  setBatchReport(report)
  expect(warnings).toEqual([report.title])
})
