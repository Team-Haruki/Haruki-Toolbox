import { computed, ref, watch } from "vue"
import type { AcceptableValue } from "reka-ui"
import { useI18n } from "vue-i18n"
import type { ComboboxOption } from "@/components/ui/combobox"
import { formatLocalizedDateTime } from "@/lib/date-time"
import { formatGameAccountLabel } from "@/lib/game-account-display"
import { isSekaiRegion, resolveSekaiRegionLabel } from "@/lib/sekai-region"
import { useSettingsStore } from "@/shared/stores/settings"
import { useUserStore } from "@/shared/stores/user"
import type { SekaiRegion } from "@/types"
import { useIntervalOptions } from "./useIntervalOptions"
import { useRankBorderMasterData } from "./useRankBorderMasterData"
import { resolveDefaultEventId } from "../lib/default-event"
import { resolveInitialRankBorderRegion } from "../lib/initial-region"
import type { RankBorderMode } from "../lib/rank-border"
import { DEFAULT_INTERVAL_SECONDS, STORAGE_KEY } from "../lib/rank-border-constants"
import type { AccountOption, PersistedState } from "../lib/rank-border-types"
import {
  hasWorldBloomChapters,
  resolveWorldBloomModeSelection,
} from "../lib/world-bloom-mode"

/**
 * The event picked by hand, for the way back from a detail page. The page
 * otherwise opens on the running event, so a tab that stays open for days does
 * not keep showing the one that was running when it was opened.
 */
let pickedEvent: { region: SekaiRegion; eventId: string } | null = null

/**
 * QUERY / FILTER state cluster for the rank-border view.
 *
 * Owns the region/event/mode/interval/account selectors, the master-options
 * lookups derived from the current region + event, and the persistence + auto
 * selection wiring that keeps those selectors coherent. The view destructures
 * everything returned here; the names deliberately match the originals so the
 * `<template>` and the remaining view code keep referencing them unchanged.
 */
export function useRankBorderQuery() {
  const { t } = useI18n()
  const userStore = useUserStore()
  const settingsStore = useSettingsStore()

  const persistedState = readPersistedState()

  const selectedRegion = ref<SekaiRegion>(resolveStartRegion())
  // A first visit opens before the account is known, on the last known server;
  // until the account is there, or the person picks a server, the choice is
  // open and not remembered.
  const regionSettled = ref(isSekaiRegion(persistedState.region))
  const selectedEventId = ref<string | null>(pickedEventId())
  const mode = ref<RankBorderMode>(persistedState.mode ?? "normal")
  const selectedWorldBloomCharacterId = ref<string | null>(persistedState.worldBloomCharacterId ?? null)
  const intervalSeconds = ref(persistedState.intervalSeconds ?? DEFAULT_INTERVAL_SECONDS)
  const selectedAccountKey = ref(persistedState.accountKey ?? "")
  const hideProfileAssets = ref(persistedState.hideProfileAssets ?? false)

  const masterOptions = useRankBorderMasterData(selectedRegion, selectedEventId)

  const eventComboboxOptions = computed<ComboboxOption[]>(() =>
    masterOptions.eventOptions.value.map((event) => ({
      value: event.value,
      label: event.label,
      description: event.startAt ? formatTimestamp(event.startAt) : null,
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
    (userStore.gameAccountBindings ?? []).map((account, index) => {
      const regionLabel = resolveSekaiRegionLabel(account.server, t)
      const userId = String(account.userId)
      return {
        key: `${account.server}:${userId}:${index}`,
        label: formatGameAccountLabel({
          regionLabel,
          uid: userId,
          hideUid: settingsStore.hideGameUserId,
        }),
        server: account.server,
        userId,
        verified: account.verified === true,
        isDefault: account.isDefault === true,
      }
    }),
  )

  const selectedAccount = computed(() =>
    accountOptions.value.find((account) => account.key === selectedAccountKey.value) ?? null,
  )

  const selectedEvent = computed(() => masterOptions.selectedEvent.value)
  const selectedWorldBloomCharacter = computed(() =>
    masterOptions.worldBloomCharacterOptions.value.find((option) => option.value === selectedWorldBloomCharacterId.value) ?? null,
  )
  const selectedActivityStartAt = computed(() =>
    (mode.value === "world_bloom" ? selectedWorldBloomCharacter.value?.chapterStartAt : null)
    ?? selectedEvent.value?.startAt
    ?? null,
  )
  const selectedActivityEndAt = computed(() =>
    (mode.value === "world_bloom" ? selectedWorldBloomCharacter.value?.aggregateAt : null)
    ?? selectedEvent.value?.aggregateAt
    ?? selectedEvent.value?.closedAt
    ?? null,
  )
  const selectedIntervalSeconds = computed(() => normalizePositiveInteger(intervalSeconds.value, Number(DEFAULT_INTERVAL_SECONDS)))
  const selectedEventIdNumber = computed(() => normalizePositiveInteger(selectedEventId.value, 0))
  const selectedWorldBloomCharacterIdNumber = computed(() =>
    normalizePositiveInteger(selectedWorldBloomCharacterId.value, 0),
  )

  // Chapters exist only for a World Link event with started chapters; the
  // chapter switch is hidden (and total mode forced) for every other event.
  const isSelectedWorldBloomEvent = computed(() =>
    hasWorldBloomChapters(selectedEvent.value, masterOptions.worldBloomCharacterOptions.value),
  )

  const modeOptions = computed(() => {
    const options: Array<{ value: "normal" | "world_bloom"; label: string }> = [
      { value: "normal", label: t("rankBorder.modes.normal") },
    ]
    if (isSelectedWorldBloomEvent.value) {
      options.push({ value: "world_bloom", label: t("rankBorder.modes.worldBloom") })
    }
    return options
  })

  const intervalOptions = useIntervalOptions()

  watch(
    () => masterOptions.eventOptions.value,
    (options) => {
      if (options.length === 0) {
        return
      }
      const picked = pickedEventId()
      selectedEventId.value = options.some((option) => option.value === picked) ? picked : resolveDefaultEventId(options)
    },
    { immediate: true },
  )

  // Keep mode + chapter valid for the selected event: this also repairs a
  // persisted chapter selection from an earlier World Link event once the
  // master data for the (possibly auto-selected) current event is known.
  watch(
    [selectedEvent, () => masterOptions.worldBloomCharacterOptions.value, mode, selectedWorldBloomCharacterId],
    () => {
      const next = resolveWorldBloomModeSelection(
        { mode: mode.value, worldBloomCharacterId: selectedWorldBloomCharacterId.value },
        selectedEvent.value,
        masterOptions.worldBloomCharacterOptions.value,
      )
      if (next.mode !== mode.value) {
        mode.value = next.mode
      }
      if (next.worldBloomCharacterId !== selectedWorldBloomCharacterId.value) {
        selectedWorldBloomCharacterId.value = next.worldBloomCharacterId
      }
    },
    { immediate: true },
  )

  watch(
    [
      selectedRegion,
      regionSettled,
      mode,
      selectedWorldBloomCharacterId,
      intervalSeconds,
      selectedAccountKey,
      hideProfileAssets,
    ],
    persistState,
  )

  watch(
    [accountOptions, () => userStore.isAccountPending],
    ([options, accountPending]) => {
      if (!regionSettled.value && !accountPending) {
        switchRegion(resolveStartRegion())
      }

      if (options.length === 0) {
        // The page can open before the account is known: the saved choice stays until it is.
        if (!accountPending) {
          selectedAccountKey.value = ""
        }
        return
      }

      if (!selectedAccount.value) {
        const sameRegionAccount = options.find((account) => account.server === selectedRegion.value)
        selectedAccountKey.value = (sameRegionAccount ?? options[0]).key
      }
    },
    { immediate: true },
  )

  function updateRegion(value: AcceptableValue) {
    if (isSekaiRegion(value)) {
      switchRegion(value)
    }
  }

  function updateMode(value: AcceptableValue) {
    if (value === "normal" || value === "world_bloom") {
      mode.value = value
    }
  }

  function updateInterval(value: AcceptableValue) {
    if (typeof value === "string" && normalizePositiveInteger(value, 0) > 0) {
      intervalSeconds.value = value
    }
  }

  function updateEvent(value: string | null) {
    if (selectedEventId.value !== value) {
      selectedWorldBloomCharacterId.value = null
    }
    selectedEventId.value = value
    // Picking the event the page would open on anyway is not worth holding on to.
    pickedEvent = value && value !== resolveDefaultEventId(masterOptions.eventOptions.value)
      ? { region: selectedRegion.value, eventId: value }
      : null
    regionSettled.value = true
  }

  function updateWorldBloomCharacter(value: AcceptableValue) {
    selectedWorldBloomCharacterId.value = typeof value === "string" ? value : null
  }

  function updateAccount(value: AcceptableValue) {
    selectedAccountKey.value = typeof value === "string" ? value : ""
    const account = selectedAccount.value
    if (!account) {
      return
    }

    switchRegion(account.server)
  }

  function switchRegion(region: SekaiRegion) {
    regionSettled.value = true
    if (region === selectedRegion.value) {
      return
    }

    selectedRegion.value = region
    selectedEventId.value = null
    pickedEvent = null
    selectedWorldBloomCharacterId.value = null
    mode.value = "normal"
  }

  function persistState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        region: regionSettled.value ? selectedRegion.value : undefined,
        mode: mode.value,
        worldBloomCharacterId: selectedWorldBloomCharacterId.value,
        intervalSeconds: intervalSeconds.value,
        accountKey: selectedAccountKey.value,
        hideProfileAssets: hideProfileAssets.value,
      } satisfies PersistedState))
    } catch {
    }
  }

  function readPersistedState(): PersistedState {
    try {
      const raw = localStorage.getItem(STORAGE_KEY)
      if (!raw) {
        return {}
      }

      const parsed = JSON.parse(raw) as PersistedState
      return typeof parsed === "object" && parsed ? parsed : {}
    } catch {
      return {}
    }
  }

  /** The remembered server, else the one the catalog pages open on. */
  function resolveStartRegion(): SekaiRegion {
    const bindings = userStore.gameAccountBindings ?? []
    const defaultBinding = bindings.find((account) => account.isDefault === true) ?? bindings[0]
    return resolveInitialRankBorderRegion({
      persisted: persistedState.region,
      mode: settingsStore.sekaiCatalogRegionMode,
      catalogRegion: settingsStore.sekaiCatalogRegion,
      accountServer: defaultBinding?.server ?? settingsStore.followedAccountRegion,
    })
  }

  function pickedEventId(): string | null {
    return pickedEvent?.region === selectedRegion.value ? pickedEvent.eventId : null
  }

  function normalizePositiveInteger(value: unknown, fallback: number): number {
    const parsed = Number(value)
    return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback
  }

  function formatTimestamp(timestamp: number | null | undefined) {
    if (!timestamp) {
      return "-"
    }

    return formatLocalizedDateTime(timestamp * 1000, "dateTime", "-")
  }

  return {
    selectedRegion,
    selectedEventId,
    mode,
    selectedWorldBloomCharacterId,
    intervalSeconds,
    selectedAccountKey,
    hideProfileAssets,
    masterOptions,
    eventComboboxOptions,
    accountOptions,
    selectedAccount,
    selectedEvent,
    selectedWorldBloomCharacter,
    selectedActivityStartAt,
    selectedActivityEndAt,
    selectedIntervalSeconds,
    selectedEventIdNumber,
    selectedWorldBloomCharacterIdNumber,
    isSelectedWorldBloomEvent,
    modeOptions,
    intervalOptions,
    updateRegion,
    updateMode,
    updateInterval,
    updateEvent,
    updateWorldBloomCharacter,
    updateAccount,
    switchRegion,
  }
}
