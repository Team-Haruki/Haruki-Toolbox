import { computed } from "vue"
import { useI18n } from "vue-i18n"
import type { ComboboxOption } from "@/shared/components/Combobox.vue"
import { formatLocalizedDateTime } from "@/lib/date-time"
import { formatGameAccountLabel } from "@/lib/game-account-display"
import { resolveSekaiRegionLabel } from "@/lib/sekai-region"
import { useSettingsStore } from "@/shared/stores/settings"
import type { AccountOption } from "../lib/rank-border-types"
import { useIntervalOptions } from "./useIntervalOptions"
import { useRankBorderSelection } from "./useRankBorderSelection"

/** The selection of the leaderboard page with the options its toolbar offers. */
export function useRankBorderQuery() {
  const { t } = useI18n()
  const settingsStore = useSettingsStore()
  const selection = useRankBorderSelection()

  const eventComboboxOptions = computed<ComboboxOption[]>(() =>
    selection.masterOptions.eventOptions.value.map((event) => ({
      value: event.value,
      label: event.label,
      description: event.startAt ? formatLocalizedDateTime(event.startAt * 1000, "dateTime", "-") : null,
      tags: [
        {
          label: `#${event.id}`,
          class: "border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-500/30 dark:bg-slate-500/15 dark:text-slate-200",
        },
        ...(event.isWorldBloom
          ? [{
              label: t("rankBorder.badges.worldBloom"),
              class: "border-cyan-200 bg-cyan-50 text-cyan-800 dark:border-cyan-500/30 dark:bg-cyan-500/10 dark:text-cyan-100",
            }]
          : []),
      ],
      keywords: [
        String(event.id),
        `#${event.id}`,
        event.eventType ?? "",
        event.assetbundleName ?? "",
      ],
    })),
  )

  const accountOptions = computed<AccountOption[]>(() =>
    selection.accounts.value.map((account) => ({
      ...account,
      label: formatGameAccountLabel({
        regionLabel: resolveSekaiRegionLabel(account.server, t),
        uid: account.userId,
        hideUid: settingsStore.hideGameUserId,
      }),
    })),
  )
  const modeOptions = computed(() => {
    const options: Array<{ value: "normal" | "world_bloom"; label: string }> = [
      { value: "normal", label: t("rankBorder.modes.normal") },
    ]
    if (selection.isSelectedWorldBloomEvent.value) {
      options.push({ value: "world_bloom", label: t("rankBorder.modes.worldBloom") })
    }
    return options
  })

  const intervalOptions = useIntervalOptions()

  return {
    ...selection,
    eventComboboxOptions,
    accountOptions,
    modeOptions,
    intervalOptions,
  }
}
