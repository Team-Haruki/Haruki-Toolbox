import { computed, ref, watch } from "vue"
import type { AcceptableValue } from "reka-ui"
import { isSekaiRegion } from "@/lib/sekai-region"
import { useSettingsStore } from "@/shared/stores/settings"
import { useUserStore } from "@/shared/stores/user"
import type { SekaiRegion } from "@/types"
import { resolveDefaultEventId } from "../lib/default-event"
import { resolveInitialRankBorderRegion } from "../lib/initial-region"
import type { RankBorderMode } from "../lib/rank-border"
import { DEFAULT_INTERVAL_SECONDS, STORAGE_KEY } from "../lib/rank-border-constants"
import type { PersistedState } from "../lib/rank-border-types"
import {
  hasWorldBloomChapters,
  resolveWorldBloomModeSelection,
} from "../lib/world-bloom-mode"
import { useRankBorderMasterData } from "./useRankBorderMasterData"

/**
 * The event picked by hand, for the way back from a detail page. The page
 * otherwise opens on the running event, so a tab that stays open for days does
 * not keep showing the one that was running when it was opened.
 */
let pickedEvent: { region: SekaiRegion; eventId: string } | null = null

/**
 * What the leaderboard page shows: the server, event, board, growth window
 * and account, with the rules that keep them consistent and what of it is
 * remembered for the next visit. `useRankBorderQuery` adds the texts.
 */
export function useRankBorderSelection() {
  const userStore = useUserStore()
  const settingsStore = useSettingsStore()

  const persistedState = readPersistedState()

  const selectedRegion = ref<SekaiRegion>(resolveStartRegion())
  /** Stays false when the session or the account could not be read: both may still arrive. */
  const isAccountKnown = computed(() =>
    userStore.sessionStatus === "signed-out"
    || (userStore.isLoggedIn && userStore.settingsSyncState === "synced"),
  )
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

  const accounts = computed(() =>
    (userStore.activeGameAccountBindings ?? []).map((account, index) => ({
      key: `${account.server}:${account.userId}:${index}`,
      server: account.server,
      userId: String(account.userId),
      verified: account.verified === true,
      isDefault: account.isDefault === true,
    })),
  )
  const selectedAccount = computed(() =>
    accounts.value.find((account) => account.key === selectedAccountKey.value) ?? null,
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
    [accounts, isAccountKnown],
    ([options, accountKnown]) => {
      if (!regionSettled.value && accountKnown) {
        switchRegion(resolveStartRegion())
      }

      if (options.length === 0) {
        // The page can open before the account is known: the saved choice stays until it is.
        if (accountKnown) {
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
    const bindings = userStore.activeGameAccountBindings ?? []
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

  return {
    selectedRegion,
    selectedEventId,
    mode,
    selectedWorldBloomCharacterId,
    intervalSeconds,
    selectedAccountKey,
    hideProfileAssets,
    masterOptions,
    accounts,
    selectedAccount,
    selectedEvent,
    selectedWorldBloomCharacter,
    selectedActivityStartAt,
    selectedActivityEndAt,
    selectedIntervalSeconds,
    selectedEventIdNumber,
    selectedWorldBloomCharacterIdNumber,
    isSelectedWorldBloomEvent,
    updateRegion,
    updateMode,
    updateInterval,
    updateEvent,
    updateWorldBloomCharacter,
    updateAccount,
    switchRegion,
  }
}
