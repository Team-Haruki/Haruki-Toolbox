import { formatNumberCN } from "@/lib/number-format"
import { asRecord } from "@/lib/record-utils"
import { UnexpectedPayloadError } from "@/shared/lib/admin/unexpected-payload"

/**
 * One item of a batch response. The request answers 200 whatever happened to
 * the items, and `success: true` can still carry a `code` and a `message`: the
 * change was made, but its follow-up (such as clearing the user's sessions)
 * was not.
 */
export interface AdminBatchItem {
  success: boolean
  code?: string
  message?: string
}

export interface AdminBatchOutcome<T extends AdminBatchItem> {
  /** Items that went through completely. */
  succeeded: number
  failed: T[]
  /** Items that were changed, with a follow-up left undone. */
  incomplete: T[]
}

/**
 * Splits a batch response (`{total, success, failed, results}`) by what
 * happened to each item. Without the item list nobody can say what happened,
 * so that is an error rather than a success.
 */
export function readBatchOutcome<T extends AdminBatchItem>(payload: unknown, path: string): AdminBatchOutcome<T> {
  const results = asRecord(payload)?.results
  if (!Array.isArray(results)) throw new UnexpectedPayloadError(path)

  const items = results as T[]
  const failed = items.filter((item) => item.success !== true)
  const incomplete = items.filter((item) => item.success === true && !!(item.code || item.message?.trim()))
  return { succeeded: items.length - failed.length - incomplete.length, failed, incomplete }
}

export function isBatchComplete(outcome: AdminBatchOutcome<AdminBatchItem>): boolean {
  return outcome.failed.length === 0 && outcome.incomplete.length === 0
}

/** One line of `AdminBatchResult`: an item that did not go through, and why. */
export interface AdminBatchProblem {
  key: string
  name: string
  id: string
  reason: string
}

/** What `AdminBatchResult` shows after a batch that did not go through for every item. */
export interface AdminBatchReport {
  title: string
  succeeded: number
  failed: number
  incomplete: number
  problems: AdminBatchProblem[]
}

type Translate = (key: string, params?: Record<string, unknown>) => string

/** The counts of a report in one line. */
export function describeBatchCounts(report: AdminBatchReport, t: Translate): string {
  const parts = [t("admin.batchResult.succeeded", { count: formatNumberCN(report.succeeded) })]
  if (report.failed > 0) {
    parts.push(t("admin.batchResult.failed", { count: formatNumberCN(report.failed) }))
  }
  if (report.incomplete > 0) {
    parts.push(t("admin.batchResult.incomplete", { count: formatNumberCN(report.incomplete) }))
  }
  return parts.join(" · ")
}
