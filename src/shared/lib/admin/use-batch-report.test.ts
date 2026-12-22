import { beforeEach, expect, it, mock } from "bun:test"
import { effectScope, ref } from "vue"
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
  const running = ref(true)
  const { batchReport, setBatchReport } = scope.run(() => useAdminBatchReport(running))!
  scope.stop()
  setBatchReport(null)
  expect(warnings).toEqual([])
  setBatchReport(report)
  expect(batchReport.value).toEqual(report)
  expect(warnings).toEqual([report.title])
})

it("does not repeat a report that was read when the admin leaves during another try", () => {
  const scope = effectScope()
  const running = ref(true)
  const { setBatchReport } = scope.run(() => useAdminBatchReport(running))!
  setBatchReport(report)
  running.value = false
  running.value = true
  scope.stop()
  expect(warnings).toEqual([])
  setBatchReport({ ...report, title: "1 user was left out" })
  expect(warnings).toEqual(["1 user was left out"])
})

it("warns on leaving about a report that the dialog of its batch still covers, not about one that was read", () => {
  for (const batchOver of [false, true]) {
    warnings = []
    const scope = effectScope()
    const running = ref(true)
    const { setBatchReport } = scope.run(() => useAdminBatchReport(running))!
    setBatchReport(report)
    expect(warnings).toEqual([])
    running.value = !batchOver
    scope.stop()
    expect(warnings).toEqual(batchOver ? [] : [report.title])
  }
})
