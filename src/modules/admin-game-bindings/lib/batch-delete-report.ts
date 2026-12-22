import type { GameBindingBatchItem } from "@/modules/admin-game-bindings/api/binding"
import { toBindingKey } from "@/modules/admin-game-bindings/lib/management-meta"
import { type AdminBatchOutcome, type AdminBatchReport, isBatchComplete } from "@/shared/lib/admin/batch-result"

type Translate = (key: string, params?: Record<string, unknown>) => string

function describeReason(item: GameBindingBatchItem, t: Translate): string {
  if (item.code === "binding_not_found") return t("adminGameBindings.batchReport.notFound")
  if (item.code === "permission_denied") return t("adminGameBindings.batchReport.permissionDenied")
  const detail = item.message?.trim()
  return detail
    ? t("adminGameBindings.batchReport.failedWithDetail", { detail })
    : t("adminGameBindings.batchReport.failed")
}

/** What to show after a batch deletion, or null when every binding was removed. */
export function buildBatchDeleteReport(
  outcome: AdminBatchOutcome<GameBindingBatchItem>,
  serverLabel: (server: string) => string,
  t: Translate
): AdminBatchReport | null {
  if (isBatchComplete(outcome)) return null
  return {
    title: t("adminGameBindings.batchReport.title"),
    succeeded: outcome.succeeded,
    failed: outcome.failed.length,
    incomplete: outcome.incomplete.length,
    problems: [...outcome.failed, ...outcome.incomplete].map((item) => ({
      key: toBindingKey(item),
      name: serverLabel(item.server),
      id: item.gameUserId,
      reason: describeReason(item, t),
    })),
  }
}
