import { toast } from "vue-sonner"
import { translate } from "@/shared/i18n"

/**
 * A warning for an action that went through only in part, shown in place of
 * its success toast. It stays until the admin closes it: the rest needs a
 * retry, and nothing else on the page shows that it is missing.
 */
export function showPersistentWarning(title: string, description: string) {
  toast.warning(title, {
    description,
    duration: Number.POSITIVE_INFINITY,
    cancel: { label: translate("common.close"), onClick: () => undefined },
  })
}
