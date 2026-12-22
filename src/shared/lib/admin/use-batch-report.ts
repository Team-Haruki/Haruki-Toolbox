import { onScopeDispose, ref } from "vue"
import { translate } from "@/shared/i18n"
import { describeBatchCounts, type AdminBatchReport } from "@/shared/lib/admin/batch-result"
import { showPersistentWarning } from "@/shared/lib/admin/persistent-warning"

/**
 * What the last batch of a page left out, for `AdminBatchResult`. It stays
 * across reloads of the list until it is dismissed. A batch goes on when the
 * admin leaves the page: what it left out is then told in a lasting warning.
 */
export function useAdminBatchReport() {
  const batchReport = ref<AdminBatchReport | null>(null)
  let hasLeft = false
  onScopeDispose(() => {
    hasLeft = true
  })

  function setBatchReport(report: AdminBatchReport | null) {
    batchReport.value = report
    if (hasLeft && report) {
      showPersistentWarning(report.title, describeBatchCounts(report, translate))
    }
  }

  return { batchReport, setBatchReport }
}
