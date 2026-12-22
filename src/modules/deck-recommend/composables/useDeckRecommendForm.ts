import type { AcceptableValue } from "reka-ui"
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, watch } from "vue"
import { useI18n } from "vue-i18n"
import { isSekaiRegion } from "@/lib/sekai-region"
import { fetchGameAccountDataWithCache } from "@/shared/sekai/user-snapshot/game-account-data"
import { isUploadedDataKnownMissing } from "@/shared/sekai/user-snapshot/upload-availability"
import { SEKAI_DATA_RECOMMEND_FETCH_MASTER_FILES } from "@/shared/sekai/worker-protocol"
import { useSekaiDataStore } from "@/shared/stores/sekai-data"
import { useSettingsStore } from "@/shared/stores/settings"
import { useUserStore } from "@/shared/stores/user"
import type { SekaiRegion } from "@/types"
import { buildMasterCardOptions } from "../lib/card-options"
import {
  createDefaultDeckForm,
  DECK_RECOMMEND_ALGORITHMS,
  DECK_RECOMMEND_CUSTOM_SIMULATED_UNIT,
  isDeckRecommendEventAttr,
  isDeckRecommendEventSimulationMode,
  isDeckRecommendExecutionMode,
  isDeckRecommendMode,
  isDeckRecommendSimulatedEventUnit,
  isDeckRecommendSkillOrderStrategy,
  isDeckRecommendSkillReferenceStrategy,
  isDeckRecommendTarget,
} from "../lib/form-fields"
import {
  hasRequiredFiles,
  isAllowedRecommendTarget,
  normalizeDeckRecommendLiveType,
  normalizeDeckRecommendUnit,
  parseWorldBloomTurn,
  pickDefaultDeckAccountKey,
  toggleSelectedValue,
} from "../lib/recommend-form-utils"
import {
  normalizeCustomBonusCharacterIds,
  parseDeckBonusTargetsInput,
  parseDeckSkillOrderInput,
  type DeckRecommendAlgorithm,
  type DeckRecommendEventAttr,
  type DeckRecommendEventSimulationInput,
  type DeckRecommendUnitType,
} from "../lib/recommend-options"
import {
  deckRunHasTeammates,
  deckRunUsesCurrentDeck,
  parseDeckNumberInputs,
  resolveDeckRunSettings,
} from "../lib/run-settings"
import {
  readDeckRecommendPreferences,
  readDeckRecommendSavedConfig,
  removeDeckRecommendSavedConfig,
  resolveInitialDeckForm,
  writeDeckRecommendPreferences,
  writeDeckRecommendSavedConfig,
} from "../lib/saved-config"
import type { DeckRecommendSingleCardOverride } from "../lib/user-data-preparation"
import { isDeckRecommendParallelLimited } from "../lib/worker-pool-policy"
import { useCharacterOptions } from "./useCharacterOptions"
import { useDeckAccountOptions } from "./useDeckAccountOptions"
import { useDeckFormOptions } from "./useDeckFormOptions"
import { useDeckFormRules } from "./useDeckFormRules"
import { useDeckFormState } from "./useDeckFormState"
import { useDeckRecommendDataOverrides } from "./useDeckRecommendDataOverrides"
import { useDeckRecommendDataPreload } from "./useDeckRecommendDataPreload"
import { useDeckRecommendFixedCards } from "./useDeckRecommendFixedCards"
import { useDeckRecommendRouteQuery } from "./useDeckRecommendRouteQuery"
import type { DeckRecommendRunnerInput, useDeckRecommendRunner } from "./useDeckRecommendRunner"
import { useWorldBloomCharacterOptions } from "./useWorldBloomCharacterOptions"
import { useWorldBloomLeader } from "./useWorldBloomLeader"
import { watchRegionData } from "./watch-region-data"

const CHARACTER_FILTER_MIN_COUNT = 5

/**
 * The form of the deck page: the fields of `useDeckFormState` joined with the
 * account, the region's data and the event they are about, what is wrong with
 * them, and the run they describe. The page renders it and hands the same
 * object to its sections (`useDeckRecommendFormContext`).
 */
export function useDeckRecommendForm(runner: ReturnType<typeof useDeckRecommendRunner>) {
  const { t } = useI18n()
  const userStore = useUserStore()
  const settingsStore = useSettingsStore()
  const sekaiDataStore = useSekaiDataStore()

  const saved = readDeckRecommendSavedConfig()
  const form = useDeckFormState(resolveInitialDeckForm(saved, readDeckRecommendPreferences()))
  const {
    selectedAccountKey, dataRegion, recommendMode, activeLiveType, executionMode,
    selectedEventId, selectedCharacterId, fixedCardIds, singleCardOverrides, simulatedWorldBloomCharacterId,
  } = form
  const options = useDeckFormOptions(form)

  /** The type of the selected event; the event select tells it once the events are read. */
  const selectedEventType = ref<string | null>(null)
  const customBonusSimulationDialogOpen = ref(false)
  // Until its account is found, a saved selection is not given up for the default one.
  let pendingSavedAccountKey = selectedAccountKey.value
  // The region follows the account unless it was saved, picked or in the address.
  let regionLocked = saved.dataRegion != null
  const routeHydrationInProgress = ref(false)

  // --- Region data ---

  // Non-reactive lite master tables (see main-thread-master); the builders
  // below derive everything the form needs from them.
  const cardOptionMasterData = shallowRef<Record<string, unknown> | null>(null)
  const regionState = computed(() => sekaiDataStore.regionStates[dataRegion.value])
  const dataReady = computed(() => regionState.value.status === "ready")
  const recommendDataReady = computed(() =>
    dataReady.value
    && regionState.value.musicMetasUpdatedAt != null
    && hasRequiredFiles(regionState.value.files, SEKAI_DATA_RECOMMEND_FETCH_MASTER_FILES),
  )
  const cardOptions = computed(() =>
    buildMasterCardOptions(cardOptionMasterData.value ?? runner.masterData.value, dataRegion.value, settingsStore.currentAssetEndpoint),
  )
  const { fixedCardOptions } = useDeckRecommendFixedCards({ recommendMode, selectedCharacterId, cardOptions, fixedCardIds })
  const characterOptions = useCharacterOptions(dataRegion)
  const { limits, ...dataOverrides } = useDeckRecommendDataOverrides({
    fields: form,
    cardOptionMasterData,
    runnerMasterData: runner.masterData,
    characterOptions: characterOptions.options,
  })

  // --- Account ---

  const { accountOptions, accountsSettled } = useDeckAccountOptions()
  const selectedAccount = computed(() =>
    accountOptions.value.find((account) => account.key === selectedAccountKey.value) ?? null)
  const ownAccount = computed(() => selectedAccount.value?.ownership !== "granted")

  // Known (from this session's fetches) to have no Suite upload, the only
  // data any deck mode reads: the run would only 404 again, so the button
  // stays off with a hint.
  const selectedAccountDataMissing = computed(() => isUploadedDataKnownMissing(
    selectedAccount.value?.server,
    selectedAccount.value?.uid,
    "suite",
  ))

  // That flag is only as fresh as the last fetch: the upload page in this tab
  // clears it, but an upload from another device or the bot cannot. Re-probe a
  // flagged account once per page visit (and once per account switch): a
  // success clears the flag through the fetch itself and leaves the data in
  // the cache for the run; another 404 keeps the hint, correctly.
  const revalidatedAvailabilityKeys = new Set<string>()
  watch(() => selectedAccount.value?.key ?? null, () => {
    const account = selectedAccount.value
    if (!account || !userStore.userId || !isUploadedDataKnownMissing(account.server, account.uid, "suite")) {
      return
    }
    const key = `${account.server}:${account.uid}`
    if (revalidatedAvailabilityKeys.has(key)) {
      return
    }
    revalidatedAvailabilityKeys.add(key)
    void fetchGameAccountDataWithCache({
      toolboxUserId: userStore.userId,
      server: account.server,
      gameUserId: account.uid,
      mode: "suite",
    }, { strategy: "check-remote" }).catch(() => undefined)
  }, { immediate: true })

  // --- Event and character ---

  // Only event-like modes have a World Bloom event: the selected event type survives a
  // switch to challenge mode, and a finale there would steal the challenge character
  // as a forced leader (ticket: "challenge_live_character_id is required").
  const worldBloom = useWorldBloomLeader({
    chapters: useWorldBloomCharacterOptions(dataRegion, selectedEventId),
    eventType: selectedEventType,
    characterId: selectedCharacterId,
    enabled: () => form.isEventLikeMode.value && !form.isEventSimulationActive.value,
  })
  const showChallengeCharacterSelect = computed(() => recommendMode.value === "challenge")
  const showCharacterSelect = computed(() => showChallengeCharacterSelect.value || worldBloom.isWorldBloom.value)

  const eventSimulation = computed<DeckRecommendEventSimulationInput>(() => {
    const isMemoryEvent = form.isMemoryEventSimulation.value
    const isWorldBloom = form.isWorldBloomSimulation.value
    const hasOwnBonuses = isMemoryEvent || isWorldBloom || form.isCustomBonusSimulation.value
    const worldBloomCharacter = characterOptions.options.value
      .find((option) => option.value === simulatedWorldBloomCharacterId.value)
    return {
      enabled: form.isEventSimulationActive.value,
      memoryEventUnit: isMemoryEvent ? form.activeSimulatedEventUnit.value : null,
      eventType: form.simulatedEventMode.value === "cheerful_carnival" ? "cheerful_carnival" : "marathon",
      attr: hasOwnBonuses ? null : form.simulatedEventAttr.value,
      unit: hasOwnBonuses ? null : form.activeSimulatedEventUnit.value,
      worldBloomTurn: isWorldBloom ? parseWorldBloomTurn(form.simulatedWorldBloomTurn.value) : null,
      worldBloomCharacterId: isWorldBloom ? simulatedWorldBloomCharacterId.value : null,
      worldBloomCharacterUnit: isWorldBloom ? normalizeDeckRecommendUnit(worldBloomCharacter?.unit) : null,
    }
  })

  // --- What is wrong with the fields ---

  const numbers = computed(() => parseDeckNumberInputs(form.values.value, limits.value))
  const bonusTargets = computed(() => parseDeckBonusTargetsInput(form.bonusTargetsInput.value))
  const showBonusTargetsInput = computed(() => recommendMode.value === "bonus")
  const isMultiLiveOptionsEnabled = computed(() => deckRunHasTeammates(recommendMode.value, activeLiveType.value))
  const isCurrentDeckEnabled = computed(() => deckRunUsesCurrentDeck(
    { useCurrentDeck: form.useCurrentDeck.value },
    { mode: recommendMode.value, ownAccount: ownAccount.value },
  ))
  const hasCharacterFilterError = computed(() =>
    form.characterFilters.value.length > 0 && form.characterFilters.value.length < CHARACTER_FILTER_MIN_COUNT,
  )
  const showSpecificSkillOrderInput = computed(() => form.skillOrderStrategy.value === "specific")
  const hasSpecificSkillOrderError = computed(() =>
    showSpecificSkillOrderInput.value && parseDeckSkillOrderInput(form.specificSkillOrderInput.value).values.length !== 5,
  )
  const hasEventSimulationError = computed(() => {
    const simulation = eventSimulation.value
    if (!simulation.enabled) {
      return false
    }
    if (form.isMemoryEventSimulation.value) {
      return !simulation.memoryEventUnit
    }
    if (form.isWorldBloomSimulation.value) {
      return !simulation.worldBloomTurn
        || !simulation.worldBloomCharacterId
        || (simulation.worldBloomTurn <= 2 && !simulation.worldBloomCharacterUnit)
    }
    if (form.isCustomBonusSimulation.value) {
      return !form.simulatedEventAttr.value || normalizeCustomBonusCharacterIds(form.customBonusCharacterIds.value).length === 0
    }
    return !simulation.attr || !simulation.unit
  })
  const dataOverridesInvalid = computed(() =>
    numbers.value.areaItemLevel.invalid
    || numbers.value.characterRank.invalid
    || numbers.value.mysekaiGateLevel.invalid
    || numbers.value.mysekaiFixtureBonusRate.invalid)
  const hasFieldError = computed(() => {
    const { multiLiveTeammatePower, multiLiveTeammateScoreUp, multiLiveScoreUpLowerBound, boost, resultLimit, engineTimeoutMs } = numbers.value
    const teammatesInvalid = multiLiveTeammatePower.invalid || multiLiveTeammateScoreUp.invalid || multiLiveScoreUpLowerBound.invalid
    return (isMultiLiveOptionsEnabled.value && teammatesInvalid)
      || boost.invalid
      || resultLimit.invalid
      || engineTimeoutMs.invalid
      || dataOverridesInvalid.value
      || hasCharacterFilterError.value
      || hasSpecificSkillOrderError.value
      || hasEventSimulationError.value
  })

  /** The run waits for the event's chapters: without them it is not known who the deck is for. */
  const waitsForChapters = computed(() =>
    form.isEventLikeMode.value && !form.isEventSimulationActive.value && !worldBloom.chaptersKnown.value)

  /** Why "开始推荐" is disabled, when the reason is something the user can fix. */
  const runBlockedHint = computed<string | null>(() => {
    if (runner.running.value) {
      return null
    }
    if (accountOptions.value.length === 0) {
      return t("deckRecommend.runner.blocked.noAccount")
    }
    if (!selectedAccount.value) {
      return t("deckRecommend.runner.blocked.selectAccount")
    }
    if (selectedAccountDataMissing.value) {
      return t("deckRecommend.runner.blocked.dataMissing")
    }
    if (waitsForChapters.value && worldBloom.chaptersState.error.value != null) {
      return t("deckRecommend.select.chaptersLoadError")
    }
    return null
  })

  const canRun = computed(() => {
    if (runner.running.value || !selectedAccount.value || !recommendDataReady.value || selectedAccountDataMissing.value) {
      return false
    }
    if (form.activeAlgorithms.value.length === 0 || hasFieldError.value) {
      return false
    }
    if (!form.selectedMusicId.value || !form.selectedDifficulty.value) {
      return false
    }
    if (recommendMode.value === "bonus" && (bonusTargets.value.targets.length === 0 || bonusTargets.value.invalidTokens.length > 0)) {
      return false
    }
    if (recommendMode.value === "challenge") {
      return Boolean(selectedCharacterId.value)
    }
    if (form.isEventLikeMode.value && !form.isEventSimulationActive.value) {
      return Boolean(selectedEventId.value) && !waitsForChapters.value
    }
    return true
  })

  // --- What the page does with the fields ---

  const {
    checkDeckRecommendRegionData,
    preloadCurrentRegionData,
    invalidateDataPreload,
    resetCardOptionMasterData,
    syncWorkerPool,
  } = useDeckRecommendDataPreload({
    runner,
    dataRegion,
    cardOptionMasterData,
    selectedAccountServer: computed(() => selectedAccount.value?.server ?? null),
    recommendDataReady,
    executionMode,
    activeAlgorithms: form.activeAlgorithms,
  })

  watch([accountOptions, accountsSettled], ([accounts, settled]) => {
    if (accounts.length === 0) {
      if (!pendingSavedAccountKey) {
        selectedAccountKey.value = ""
      }
      return
    }

    if (pendingSavedAccountKey) {
      if (accounts.some((account) => account.key === pendingSavedAccountKey)) {
        selectedAccountKey.value = pendingSavedAccountKey
        pendingSavedAccountKey = ""
        return
      }
      // A saved granted selection cannot resolve before the aggregate's
      // first load settles — keep waiting instead of dropping it.
      if (pendingSavedAccountKey.startsWith("grant:") && !settled) {
        return
      }
      pendingSavedAccountKey = ""
    }

    if (!accounts.some((account) => account.key === selectedAccountKey.value)) {
      if (selectedAccountKey.value.startsWith("grant:") && !settled) {
        return
      }
      selectedAccountKey.value = pickDefaultDeckAccountKey(accounts)
    }
  }, { immediate: true })

  watch(selectedAccount, (account) => {
    if (account && !regionLocked) {
      dataRegion.value = account.server
    }
    if (!ownAccount.value) {
      form.useCurrentDeck.value = false
    }
    // A saved granted selection resolves after mount; re-check so the account
    // server's honors master is ensured even when dataRegion is locked and
    // never flips.
    if (account) {
      checkDeckRecommendRegionData(dataRegion.value)
    }
  }, { immediate: true })

  watch(dataRegion, () => {
    invalidateDataPreload()
    resetCardOptionMasterData()
    if (!routeHydrationInProgress.value) {
      const { selectedEventId, selectedCharacterId, selectedMusicId, selectedDifficulty } = createDefaultDeckForm()
      form.fill({ selectedEventId, selectedCharacterId, selectedMusicId, selectedDifficulty })
      selectedEventType.value = null
    }
    runner.reset()
    checkDeckRecommendRegionData(dataRegion.value)
  })

  useDeckRecommendRouteQuery({
    form,
    routeHydrationInProgress,
    lockRegion: () => {
      regionLocked = true
    },
  })

  watch(form.signature, () => runner.reset())

  // A card forced into the team is calculated the way its rarity's training row says.
  watch(() => fixedCardIds.value.join(","), () => {
    if (isCurrentDeckEnabled.value) {
      return
    }
    const existingIds = new Set(singleCardOverrides.value.map((item) => item.cardId))
    const additions = fixedCardIds.value
      .filter((cardId) => !existingIds.has(cardId))
      .map(createSingleCardOverrideFromTrainingConfig)
    if (additions.length > 0) {
      singleCardOverrides.value = [...singleCardOverrides.value, ...additions]
    }
  })

  useDeckFormRules(form, {
    keepSkillStrategies: Boolean(saved.skillOrderStrategy || saved.skillReferenceStrategy),
  })

  watch([
    () => form.selectedAlgorithms.value.join(","),
    () => form.activeAlgorithms.value.join(","),
    executionMode,
    form.algorithmSelectionMode,
  ], () => {
    writeDeckRecommendPreferences({
      algorithms: form.selectedAlgorithms.value,
      algorithmsAuto: form.algorithmSelectionMode.value === "auto",
      executionMode: executionMode.value,
    })
    syncWorkerPool()
  }, { immediate: true })

  watch(() => runner.running.value, (running) => {
    if (!running) {
      syncWorkerPool()
    }
  })

  watch(form.isCustomBonusSimulation, (enabled) => {
    if (!enabled) {
      customBonusSimulationDialogOpen.value = false
    }
  })

  watch([
    () => form.isEventSimulationActive.value && form.isWorldBloomSimulation.value,
    simulatedWorldBloomCharacterId,
    () => characterOptions.options.value[0]?.value ?? null,
  ], ([isActive, characterId, firstCharacterId]) => {
    if (isActive && !characterId && firstCharacterId) {
      simulatedWorldBloomCharacterId.value = firstCharacterId
    }
  }, { immediate: true })

  // A character belongs to the challenge or the World Bloom event it was picked
  // for. The saved one waits for the type of the saved event.
  watch([
    showCharacterSelect,
    () => selectedEventId.value != null && selectedEventType.value == null,
    recommendMode,
  ], ([isShown, isTypeUnknown, mode], [, , previousMode]) => {
    const isOtherMode = previousMode != null && mode !== previousMode
    if (!isShown && (!isTypeUnknown || isOtherMode)) {
      selectedCharacterId.value = null
    }
  }, { immediate: true })

  watchRegionData({ region: dataRegion, ready: recommendDataReady, state: regionState }, preloadCurrentRegionData)

  onMounted(() => {
    checkDeckRecommendRegionData(dataRegion.value)
    void runner.preloadEngine().catch(() => undefined)
    preloadCurrentRegionData()
  })

  onBeforeUnmount(() => {
    invalidateDataPreload()
    void runner.disposeEngine().catch(() => undefined)
  })

  function createSingleCardOverrideFromTrainingConfig(cardId: number): DeckRecommendSingleCardOverride {
    const option = cardOptions.value.find((item) => item.id === cardId) ?? null
    const rarityConfig = option?.rarity
      ? form.trainingConfig.value.find((item) => item.rarity === option.rarity) ?? null
      : null

    return {
      cardId,
      disabled: false,
      level: rarityConfig?.maxLevel ? option?.maxLevel ?? null : null,
      skillLevel: rarityConfig?.maxSkillLevel ? option?.maxSkillLevel ?? null : null,
      masterRank: rarityConfig?.maxMasterRank ? 5 : null,
      episodeState: rarityConfig?.episodesRead ? "both" : null,
      canvas: rarityConfig ? rarityConfig.mySekaiCanvas : null,
    }
  }

  function createRunnerInput(): DeckRecommendRunnerInput {
    const isCustomBonus = form.isCustomBonusSimulation.value
    return {
      account: selectedAccount.value,
      dataRegion: dataRegion.value,
      mode: recommendMode.value,
      target: form.activeRecommendTarget.value,
      liveType: activeLiveType.value,
      algorithms: form.activeAlgorithms.value,
      executionMode: executionMode.value,
      eventId: selectedEventId.value,
      characterId: showChallengeCharacterSelect.value ? selectedCharacterId.value : worldBloom.chapterCharacterId.value,
      forcedLeaderCharacterId: worldBloom.forcedLeaderCharacterId.value,
      eventSimulation: eventSimulation.value,
      targetBonuses: bonusTargets.value.targets,
      customBonusAttr: isCustomBonus ? form.simulatedEventAttr.value : null,
      customBonusCharacterIds: isCustomBonus ? form.customBonusCharacterIds.value : [],
      customBonusCharacterSupportUnits: isCustomBonus ? form.customBonusSupportUnits.value : {},
      filterOtherUnit: isCustomBonus && form.filterOtherUnit.value,
      boost: numbers.value.boost.value,
      resultLimit: numbers.value.resultLimit.value,
      timeoutMs: numbers.value.engineTimeoutMs.value,
      musicId: form.selectedMusicId.value,
      difficulty: form.selectedDifficulty.value,
      ...resolveDeckRunSettings(form.values.value, {
        mode: recommendMode.value,
        liveType: activeLiveType.value,
        ownAccount: ownAccount.value,
        limits: limits.value,
      }),
    }
  }

  /** Throws when the browser refuses to store it. */
  function save() {
    writeDeckRecommendSavedConfig(form.values.value)
  }

  /** Forgets the saved form and starts over with the default one. */
  function clear() {
    removeDeckRecommendSavedConfig()
    regionLocked = false
    pendingSavedAccountKey = ""
    const accountKey = pickDefaultDeckAccountKey(accountOptions.value)
    const account = accountOptions.value.find((option) => option.key === accountKey)
    form.reset({
      selectedAccountKey: accountKey,
      ...(account ? { dataRegion: account.server } : {}),
    })
    selectedEventType.value = null
    customBonusSimulationDialogOpen.value = false
  }

  /** The change of a select: the value, once `isValid` takes it. */
  function choose<T extends string>(isValid: (value: string) => value is T, apply: (value: T) => void) {
    return (value: AcceptableValue) => {
      if (typeof value === "string" && isValid(value)) {
        apply(value)
      }
    }
  }

  function updateAccount(value: AcceptableValue) {
    regionLocked = false
    pendingSavedAccountKey = ""
    selectedAccountKey.value = typeof value === "string" ? value : ""
  }

  function updateLiveType(value: AcceptableValue) {
    const next = typeof value === "string" ? normalizeDeckRecommendLiveType(value) : null
    if (next && !form.isLiveTypeLocked.value) {
      form.liveType.value = next
    }
  }

  function toggleAlgorithm(value: DeckRecommendAlgorithm, checked: boolean) {
    const next = DECK_RECOMMEND_ALGORITHMS.filter((algorithm) =>
      algorithm === value ? checked : form.selectedAlgorithms.value.includes(algorithm))
    // The selector sits in the expert sheet, away from the run button: never
    // leave a selection that cannot run.
    if (next.length > 0) {
      form.algorithmSelectionMode.value = "manual"
      form.selectedAlgorithms.value = next
    }
  }

  return {
    // The fields the sections edit, each a ref of its own.
    ...form,
    ...options,
    ...dataOverrides,

    running: runner.running,
    dataReady,
    cardOptions,
    fixedCardOptions,
    accountOptions,
    selectedAccount,
    selectedAccountLabel: computed(() => selectedAccount.value?.label ?? ""),
    selectedEventType,
    routeHydrationInProgress,

    // Which parts of the form apply
    showRecommendTargetSelect: computed(() => recommendMode.value !== "bonus"),
    showLiveTypeSelect: computed(() => recommendMode.value !== "mysekai"),
    showChallengeCharacterSelect,
    showEventConditionSection: computed(() => !showChallengeCharacterSelect.value),
    isEventSimulationAvailable: form.isEventLikeMode,
    showBonusTargetsInput,
    showSpecificSkillOrderInput,
    isMultiLiveOptionsEnabled,
    isCurrentDeckEnabled,
    characterOptionsLoading: characterOptions.state.loading,
    characterFilterMinCount: CHARACTER_FILTER_MIN_COUNT,
    characterFilterMaxCount: computed(() => Math.max(characterOptions.options.value.length, 26)),
    showWorldBloomCharacterSelect: worldBloom.isWorldBloom,
    characterSelectAllowedIds: worldBloom.allowedCharacterIds,
    worldBloomCharacterSelectAllowNone: worldBloom.isFinale,
    worldBloomChapters: worldBloom.chaptersState,
    worldBloomChaptersKnown: worldBloom.chaptersKnown,
    /** Why the device will not run the chosen algorithms side by side (null when it will). */
    executionModeLimitedHint: computed<string | null>(() =>
      isDeckRecommendParallelLimited(executionMode.value, form.activeAlgorithms.value.length, runner.deviceProfile)
        ? t("deckRecommend.form.executionModeLimitedHint")
        : null),
    isAlgorithmSelected: (value: DeckRecommendAlgorithm) => form.activeAlgorithms.value.includes(value),
    isAlgorithmDisabled: () => runner.running.value || recommendMode.value === "bonus",
    filterSelectionLabel: (count: number) => count === 0
      ? t("deckRecommend.options.filters.none")
      : t("deckRecommend.options.filters.selectedCount", { count }),

    // What is wrong with them
    engineTimeoutMs: computed(() => numbers.value.engineTimeoutMs.value),
    resultLimitInvalid: computed(() => numbers.value.resultLimit.invalid),
    engineTimeoutInvalid: computed(() => numbers.value.engineTimeoutMs.invalid),
    boostInvalid: computed(() => numbers.value.boost.invalid),
    multiLiveTeammatePowerInvalid: computed(() => numbers.value.multiLiveTeammatePower.invalid),
    multiLiveTeammateScoreUpInvalid: computed(() => numbers.value.multiLiveTeammateScoreUp.invalid),
    multiLiveScoreUpLowerBoundInvalid: computed(() => numbers.value.multiLiveScoreUpLowerBound.invalid),
    dataOverridesInvalid,
    hasCharacterFilterError,
    hasSpecificSkillOrderError,
    hasEventSimulationError,
    eventSimulationErrorMessage: computed(() => form.isCustomBonusSimulation.value
      ? t("deckRecommend.options.eventSimulation.customBonusInvalid")
      : t("deckRecommend.options.eventSimulation.invalid")),
    hasBonusTargetsError: computed(() =>
      showBonusTargetsInput.value && form.bonusTargetsInput.value.trim() !== "" && bonusTargets.value.invalidTokens.length > 0),
    runBlockedHint,
    canRun,

    // Dialogs and folded lists the sections open; they stay as left while a section is closed.
    customBonusSimulationDialogOpen,
    areaItemOverrideOpen: ref(false),
    characterRankOverrideOpen: ref(false),
    mysekaiGateOverrideOpen: ref(false),
    mysekaiFixtureBonusOverrideOpen: ref(false),

    // Changes
    updateAccount,
    updateDataRegion: choose(isSekaiRegion, (value: SekaiRegion) => {
      regionLocked = false
      dataRegion.value = value
    }),
    updateRecommendMode: choose(isDeckRecommendMode, (value) => {
      recommendMode.value = value
    }),
    updateRecommendTarget: choose(isDeckRecommendTarget, (value) => {
      if (isAllowedRecommendTarget(value, recommendMode.value)) {
        form.recommendTarget.value = value
      }
    }),
    updateLiveType,
    toggleAlgorithm,
    updateExecutionMode: choose(isDeckRecommendExecutionMode, (value) => {
      executionMode.value = value
    }),
    updateBoostInput: (value: AcceptableValue) => {
      if (options.boostOptions.value.some((option) => option.value === value)) {
        form.boostInput.value = String(value)
      }
    },
    updateEventSimulationMode: choose(isDeckRecommendEventSimulationMode, (value) => {
      form.simulatedEventMode.value = value
      if (value === "memory_event" && !form.activeSimulatedEventUnit.value) {
        form.simulatedEventUnit.value = null
      }
    }),
    updateSimulatedEventAttr: choose(isDeckRecommendEventAttr, (value) => {
      form.simulatedEventAttr.value = value
    }),
    updateSimulatedEventUnit: choose(isDeckRecommendSimulatedEventUnit, (value) => {
      form.simulatedEventUnit.value = value
      if (value === DECK_RECOMMEND_CUSTOM_SIMULATED_UNIT) {
        customBonusSimulationDialogOpen.value = true
      }
    }),
    updateSimulatedWorldBloomTurn: (value: AcceptableValue) => {
      form.simulatedWorldBloomTurn.value = typeof value === "string" ? value : null
    },
    updateSkillOrderStrategy: choose(isDeckRecommendSkillOrderStrategy, (value) => {
      form.skillOrderStrategy.value = value
    }),
    updateSkillReferenceStrategy: choose(isDeckRecommendSkillReferenceStrategy, (value) => {
      form.skillReferenceStrategy.value = value
    }),
    toggleAttrFilter: (value: DeckRecommendEventAttr, checked: boolean) => {
      form.attrFilters.value = toggleSelectedValue(form.attrFilters.value, value, checked)
    },
    toggleUnitFilter: (value: DeckRecommendUnitType, checked: boolean) => {
      form.unitFilters.value = toggleSelectedValue(form.unitFilters.value, value, checked)
    },

    createRunnerInput,
    save,
    clear,
  }
}

export type DeckRecommendForm = ReturnType<typeof useDeckRecommendForm>
