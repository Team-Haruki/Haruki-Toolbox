import { computed } from "vue"
import { useI18n } from "vue-i18n"

/** The growth windows of both pages; the tracker keeps figures for these four. */
export function useIntervalOptions() {
  const { t } = useI18n()
  return computed(() => [
    { value: "900", label: t("rankBorder.intervals.minutes", { value: 15 }, 15) },
    { value: "3600", label: t("rankBorder.intervals.hours", { value: 1 }, 1) },
    { value: "21600", label: t("rankBorder.intervals.hours", { value: 6 }, 6) },
    { value: "86400", label: t("rankBorder.intervals.hours", { value: 24 }, 24) },
  ])
}
