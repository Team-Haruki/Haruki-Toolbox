<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from "vue"
import { useMediaQuery } from "@vueuse/core"
import { useI18n } from "vue-i18n"
import { toast } from "vue-sonner"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { resolveSekaiRegionLabel } from "@/lib/sekai-region"
import PageHeader from "@/shared/components/PageHeader.vue"
import { describeErrorCause } from "@/lib/error-utils"
import { useSettingsStore } from "@/shared/stores/settings"
import CustomBonusSimulationDialog from "../components/CustomBonusSimulationDialog.vue"
import DeckAdvancedSection from "../components/DeckAdvancedSection.vue"
import DeckAttributionFooter from "../components/DeckAttributionFooter.vue"
import DeckBasicSection from "../components/DeckBasicSection.vue"
import DeckClearConfigDialog from "../components/DeckClearConfigDialog.vue"
import DeckConfigActions from "../components/DeckConfigActions.vue"
import DeckConfigSummaryBar from "../components/DeckConfigSummaryBar.vue"
import DeckExpertSheet from "../components/DeckExpertSheet.vue"
import DeckResultPanel from "../components/DeckResultPanel.vue"
import { provideDeckRecommendFormContext } from "../composables/deck-recommend-form-context"
import { useDeckRecommendForm } from "../composables/useDeckRecommendForm"
import { useDeckRecommendRunner } from "../composables/useDeckRecommendRunner"
import { buildDeckResultViews } from "../lib/card-thumbnail"
import { algorithmLabel } from "../lib/deck-result-metrics"
import { describeDeckRecommendError } from "../lib/engine-errors"
import {
  resolveEventCardBonusLimit,
  resolveEventSkillScoreUpLimit,
  resolveEventTotalPowerLimit,
} from "../lib/master-options"
import { DEFAULT_DECK_RECOMMEND_ALGORITHMS, DEFAULT_DECK_RECOMMEND_TIMEOUT_MS } from "../lib/recommend-options"
import { didDeckRecommendSearchTimeOut } from "../lib/recommend-results"
import { DeckRecommendEngineReleasedError } from "../lib/recommend-worker-client"

const { t, locale } = useI18n()
const settingsStore = useSettingsStore()
const runner = useDeckRecommendRunner()
const form = useDeckRecommendForm(runner)
provideDeckRecommendFormContext(form)
const {
  dataReady,
  dataRegion,
  recommendMode,
  activeRecommendTarget,
  activeLiveType,
  selectedAlgorithms,
  selectedEventId,
  selectedAccount,
  modeOptions,
  canRun,
  runBlockedHint,
  isEventLikeMode,
  isEventSimulationActive,
  isWorldBloomSimulation,
  customBonusSimulationDialogOpen,
  customBonusCharacterIds,
  customBonusSupportUnits,
  filterOtherUnit,
} = form

const advancedConfigOpen = ref(false)
const expertConfigOpen = ref(false)
const clearConfigConfirmOpen = ref(false)
const configCollapsed = ref(false)

// Wide screens show config and results side by side, so the config card
// never collapses there; narrow screens fold it into the summary bar after
// a run so the results are the first thing on screen.
const isTwoPane = useMediaQuery("(min-width: 1280px)")
const showConfigCard = computed(() => isTwoPane.value || !configCollapsed.value)
const showSummaryBar = computed(() => !isTwoPane.value && configCollapsed.value)

// Chromium can lock a gesture to the pane and make later wheel events non-cancelable.
// Split the distance from the first event, keeping fractional trackpad deltas across frames.
let wheelRemainder = 0
function onConfigWheel(event: WheelEvent) {
  if (!isTwoPane.value || !event.cancelable || event.defaultPrevented
    || event.ctrlKey || event.metaKey || event.shiftKey
    || event.deltaMode !== WheelEvent.DOM_DELTA_PIXEL || Math.abs(event.deltaY) <= Math.abs(event.deltaX)) {
    return
  }
  const pane = event.currentTarget as HTMLElement
  const maxScroll = pane.scrollHeight - pane.clientHeight
  if (maxScroll <= 0) return

  event.preventDefault()
  wheelRemainder += event.deltaY
  const delta = Math.round(wheelRemainder)
  wheelRemainder -= delta
  const target = pane.scrollTop + delta
  const next = Math.min(maxScroll, Math.max(0, target))
  pane.scrollTop = next
  if (target !== next) window.scrollBy(0, target - next)
}

const configSummaryItems = computed<string[]>(() => {
  const labelOf = <T extends string>(options: readonly { value: T; label: string }[], value: T) =>
    options.find((option) => option.value === value)?.label ?? ""
  // The default search needs no mention; a hand-picked set does.
  const hasOwnAlgorithms = recommendMode.value !== "bonus"
    && selectedAlgorithms.value.join(",") !== DEFAULT_DECK_RECOMMEND_ALGORITHMS.join(",")
  return [
    labelOf(modeOptions.value, recommendMode.value),
    form.selectedAccountLabel.value,
    resolveSekaiRegionLabel(dataRegion.value, t),
    form.showRecommendTargetSelect.value ? form.activeRecommendTargetLabel.value : "",
    form.showLiveTypeSelect.value ? labelOf(form.liveTypeOptions.value, activeLiveType.value) : "",
    hasOwnAlgorithms ? selectedAlgorithms.value.map((value) => algorithmLabel(t, value)).join(" + ") : "",
  ].filter((item) => item.length > 0)
})

// --- Result ---

const resultDecks = computed(() =>
  buildDeckResultViews(runner.result.value, runner.masterData.value, dataRegion.value, settingsStore.currentAssetEndpoint),
)
const resultWarnings = computed(() => {
  const warnings: Array<{ key: string; message: string }> = []
  if (runner.currentDeckSource.value === "uploaded") {
    warnings.push({ key: "uploaded-deck", message: t("deckRecommend.result.uploadedDeckWarning") })
  }
  const timeoutMs = form.engineTimeoutMs.value ?? DEFAULT_DECK_RECOMMEND_TIMEOUT_MS
  if (didDeckRecommendSearchTimeOut(runner.algorithmTimings.value, timeoutMs)) {
    warnings.push({ key: "search-timeout", message: t("deckRecommend.result.searchTimeoutWarning") })
  }

  const eventId = isEventLikeMode.value && !isEventSimulationActive.value ? selectedEventId.value : null
  const master = runner.masterData.value
  const totalPowerLimit = resolveEventTotalPowerLimit(eventId, master?.eventTotalPowerLimits)
  if (totalPowerLimit != null) {
    warnings.push({
      key: "total-power",
      message: t("deckRecommend.result.totalPowerLimitWarning", { value: formatInteger(totalPowerLimit) }),
    })
  }
  const cardBonusLimit = resolveEventCardBonusLimit(eventId, master?.eventCardBonusLimits)
  if (cardBonusLimit != null) {
    warnings.push({
      key: "card-bonus",
      message: t("deckRecommend.result.eventCardBonusLimitWarning", { count: cardBonusLimit }),
    })
  }
  const skillScoreUpLimit = resolveEventSkillScoreUpLimit(eventId, master?.eventSkillScoreUpLimits)
  if (skillScoreUpLimit != null) {
    warnings.push({
      key: "skill-score-up",
      message: t("deckRecommend.result.eventSkillScoreUpLimitWarning", { value: skillScoreUpLimit }),
    })
  }
  return warnings
})
const songRankingAvailable = computed(() =>
  recommendMode.value === "event" && selectedEventId.value != null && !isEventSimulationActive.value,
)
const songRankingLiveType = computed<"multi" | "solo">(() => activeLiveType.value === "solo" ? "solo" : "multi")
const assumeWorldBloomResult = computed(() =>
  form.showWorldBloomCharacterSelect.value || (isEventSimulationActive.value && isWorldBloomSimulation.value),
)

function formatInteger(value: number) {
  return new Intl.NumberFormat(locale.value, { maximumFractionDigits: 0 }).format(value)
}

// Coming back to the page within the session: show the last result again when
// the form still matches it. Each try waits for the form's own watchers, which
// drop a result that belongs to another form.
function tryRestoreLastResult() {
  void nextTick(() => {
    if (!form.routeHydrationInProgress.value && !runner.hasResult.value && selectedAccount.value) {
      runner.restoreLastResult(form.createRunnerInput())
    }
  })
}
onMounted(tryRestoreLastResult)
watch(form.routeHydrationInProgress, (inProgress) => {
  if (!inProgress) {
    tryRestoreLastResult()
  }
})
// Bindings and the saved account selection hydrate after mount, and the
// result depends on the account.
watch(() => selectedAccount.value?.key ?? null, tryRestoreLastResult)

// --- Actions ---

async function runRecommend() {
  configCollapsed.value = true
  try {
    await runner.run(form.createRunnerInput())
    toast.success(t("deckRecommend.toast.runSuccessTitle"))
  } catch (error) {
    // The result panel's inline card carries the upload guidance; no toast on top of it.
    if (runner.userDataMissing.value || error instanceof DeckRecommendEngineReleasedError) {
      return
    }

    configCollapsed.value = false
    const described = runner.errorDescription.value ?? describeDeckRecommendError(error)
    toast.error(t("deckRecommend.toast.runFailedTitle"), {
      description: described.detail
        ? `${described.message}\n${t("core.errors.detail", { detail: described.detail })}`
        : described.message,
    })
  }
}

function saveDeckRecommendConfig() {
  try {
    form.save()
    toast.success(t("deckRecommend.toast.configSavedTitle"))
  } catch (error) {
    toast.error(t("deckRecommend.toast.configSaveFailedTitle"), {
      description: describeErrorCause(error),
    })
  }
}

function clearDeckRecommendConfig() {
  form.clear()
  clearConfigConfirmOpen.value = false
  toast.success(t("deckRecommend.toast.configClearedTitle"))
}
</script>

<template>
  <div class="flex min-w-0 w-full flex-1 flex-col py-1 sm:px-2 sm:py-4">
    <div class="mx-auto min-w-0 w-full max-w-[100rem] space-y-3 sm:space-y-4">
      <PageHeader :title="t('deckRecommend.title')" :description="t('deckRecommend.description')" class="px-3 sm:px-0" />
      <!-- Wide screens: config pane on the left stays put while the results scroll on the right. -->
      <div class="grid min-w-0 grid-cols-1 gap-3 sm:gap-4 xl:grid-cols-[24rem_minmax(0,1fr)] xl:items-start">
        <div
          class="min-w-0 xl:sticky xl:top-16 xl:max-h-[calc(100dvh-5rem)] xl:overflow-y-auto xl:rounded-xl"
          @wheel="onConfigWheel"
        >
          <!-- Compact card with its own header/footer paddings: the vertical padding and gap are owned by the sections. -->
          <section v-show="showConfigCard" class="rounded-xl border bg-card" data-testid="deck-config">
            <div class="@container border-b border-border/60 px-3 py-3 sm:px-4">
              <Tabs :model-value="recommendMode" class="w-full min-w-0" @update:model-value="form.updateRecommendMode">
                <TabsList class="grid h-auto w-full grid-cols-3 gap-1 @xs:grid-cols-5">
                  <TabsTrigger
                    v-for="option in modeOptions"
                    :key="option.value"
                    :value="option.value"
                    class="h-auto min-h-8 min-w-0 px-1 text-xs leading-tight whitespace-normal @2xl:text-sm"
                  >
                    {{ option.label }}
                  </TabsTrigger>
                </TabsList>
              </Tabs>
            </div>
            <div class="@container grid min-w-0 grid-cols-1 gap-4 px-3 py-4 sm:px-4">
              <DeckBasicSection />

              <DeckAdvancedSection v-model:open="advancedConfigOpen" />

              <DeckExpertSheet v-model:open="expertConfigOpen" />
            </div>
            <!-- Sticks to the bottom of the scrolling pane, so the run button is always reachable. -->
            <div class="sticky bottom-0 z-10 rounded-b-xl border-t border-border/60 bg-card" data-page-bottom-bar>
              <DeckConfigActions
                :running="runner.running.value"
                :can-run="canRun"
                :hint="runBlockedHint"
                @expert="expertConfigOpen = true"
                @save="saveDeckRecommendConfig"
                @clear="clearConfigConfirmOpen = true"
                @run="runRecommend"
              />
            </div>
          </section>

          <DeckConfigSummaryBar
            v-show="showSummaryBar"
            :items="configSummaryItems"
            :running="runner.running.value"
            :can-run="canRun"
            @edit="configCollapsed = false"
            @run="runRecommend"
          />
        </div>

        <div class="min-w-0">
          <DeckResultPanel
            :runner="runner"
            :result-decks="resultDecks"
            :warnings="resultWarnings"
            :mode="recommendMode"
            :target="activeRecommendTarget"
            :assume-world-bloom="assumeWorldBloomResult"
            :data-region="dataRegion"
            :account-server="selectedAccount?.server ?? null"
            :event-id="selectedEventId"
            :live-type="songRankingLiveType"
            :song-ranking-available="songRankingAvailable"
          />
        </div>
      </div>

      <DeckAttributionFooter />

      <DeckClearConfigDialog
        v-model:open="clearConfigConfirmOpen"
        @confirm="clearDeckRecommendConfig"
      />

      <CustomBonusSimulationDialog
        v-model:open="customBonusSimulationDialogOpen"
        v-model:character-ids="customBonusCharacterIds"
        v-model:support-units="customBonusSupportUnits"
        v-model:filter-other-unit="filterOtherUnit"
        :region="dataRegion"
        :running="runner.running.value"
        :data-ready="dataReady"
      />
    </div>
  </div>
</template>
