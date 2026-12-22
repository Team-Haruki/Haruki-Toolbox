import { onScopeDispose, ref, type Ref } from "vue"
import { translate } from "@/shared/i18n"
import { describeBatchCounts, type AdminBatchReport } from "@/shared/lib/admin/batch-result"
import { showPersistentWarning } from "@/shared/lib/admin/persistent-warning"

/**
 * What the last batch of a page left out, for `AdminBatchResult`. It stays
 * across reloads of the list until it is dismissed. A batch goes on when the
 * admin leaves the page: what it left out is then told in a lasting warning.
 * The same goes for a report they could not read yet: until the batch is over
 * (`running`), which includes the reload of the list, its dialog covers it.
 */
export function useAdminBatchReport(running: Ref<boolean>) {
  const batchReport = ref<AdminBatchReport | null>(null)
  let hasLeft = false

  function warnIfUnread() {
    if (hasLeft && running.value && batchReport.value) {
      showPersistentWarning(batchReport.value.title, describeBatchCounts(batchReport.value, translate))
    }
  }

  onScopeDispose(() => {
    hasLeft = true
    warnIfUnread()
  })

  function setBatchReport(report: AdminBatchReport | null) {
    batchReport.value = report
    warnIfUnread()
  }

  return { batchReport, setBatchReport }
}
