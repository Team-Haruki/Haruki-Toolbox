<script setup lang="ts">
import { computed } from "vue"
import { LucideSettings2 } from "lucide-vue-next"
import { useI18n } from "vue-i18n"
import { RouterLink } from "vue-router"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { resolveSekaiRegionLabel, SEKAI_REGION_OPTIONS } from "@/lib/sekai-region"
import GameAccountOption from "@/shared/components/GameAccountOption.vue"
import CatalogInlineError from "@/shared/components/catalog/CatalogInlineError.vue"
import CharacterSelect from "./CharacterSelect.vue"
import EventSelect from "@/modules/events/components/EventSelect.vue"
import MusicSelect from "@/modules/music-library/components/MusicSelect.vue"
import { useDeckRecommendFormContext } from "../composables/deck-recommend-form-context"

const { t, locale } = useI18n()
const {
  running,
  dataReady,
  recommendMode,
  dataRegion,
  selectedAccountKey,
  accountOptions,
  updateAccount,
  updateDataRegion,
  showRecommendTargetSelect,
  activeRecommendTarget,
  activeRecommendTargetLabel,
  updateRecommendTarget,
  recommendTargetOptions,
  showChallengeCharacterSelect,
  selectedCharacterId,
  characterOptionsLoading,
  showLiveTypeSelect,
  activeLiveType,
  isLiveTypeLocked,
  updateLiveType,
  liveTypeOptions,
  selectedMusicId,
  selectedDifficulty,
  showEventConditionSection,
  eventSimulationEnabled,
  isEventSimulationAvailable,
  isEventSimulationActive,
  selectedEventId,
  selectedEventType,
  showWorldBloomCharacterSelect,
  characterSelectAllowedIds,
  worldBloomCharacterSelectAllowNone,
  worldBloomChapters,
  worldBloomChaptersKnown,
  simulatedEventMode,
  updateEventSimulationMode,
  eventSimulationModeOptions,
  isWorldBloomSimulation,
  isMemoryEventSimulation,
  simulatedEventAttr,
  updateSimulatedEventAttr,
  simulatedEventUnit,
  updateSimulatedEventUnit,
  eventUnitOptions,
  eventAttrOptions,
  isCustomBonusSimulation,
  customBonusCharacterIds,
  customBonusSimulationDialogOpen,
  simulatedWorldBloomTurn,
  updateSimulatedWorldBloomTurn,
  worldBloomTurnOptions,
  simulatedWorldBloomCharacterId,
  hasEventSimulationError,
  eventSimulationErrorMessage,
  showBonusTargetsInput,
  bonusTargetsInput,
  hasBonusTargetsError,
} = useDeckRecommendFormContext()

const selectedAccountOption = computed(() =>
  accountOptions.value.find((account) => account.key === selectedAccountKey.value) ?? null,
)
</script>

<template>
  <section class="grid min-w-0 grid-cols-1 gap-4">
    <div class="grid min-w-0 grid-cols-1 gap-3">
      <h2 class="text-sm font-semibold">
        {{ t("deckRecommend.groups.accountTarget") }}
      </h2>
      <!-- Label left, control right, so the selects line up down the pane; two columns of rows once the form is wide. -->
      <div class="grid min-w-0 grid-cols-1 gap-x-6 gap-y-2 @3xl:grid-cols-2">
        <!-- The account option (server, id, badges) needs the full pane width; it shares a row only on wide forms. -->
        <div class="grid min-w-0 grid-cols-[5.5rem_minmax(0,1fr)] items-center gap-x-3 gap-y-1">
          <Label id="deck-account-label" for="deck-account" class="text-sm leading-tight font-normal text-muted-foreground">{{ t("deckRecommend.form.account") }}</Label>
          <Select id="deck-account" :model-value="selectedAccountKey" :disabled="accountOptions.length === 0" @update:model-value="updateAccount">
            <SelectTrigger class="w-full" aria-labelledby="deck-account-label">
              <GameAccountOption
                v-if="selectedAccountOption"
                :server="selectedAccountOption.server"
                :user-id="selectedAccountOption.uid"
                :verified="selectedAccountOption.verified"
                :is-default="selectedAccountOption.isDefault"
                :ownership="selectedAccountOption.ownership"
              />
              <span v-else class="text-sm text-muted-foreground">
                {{ t("deckRecommend.form.accountPlaceholder") }}
              </span>
            </SelectTrigger>
            <SelectContent>
              <SelectItem v-for="account in accountOptions" :key="account.key" :value="account.key">
                <GameAccountOption
                  :server="account.server"
                  :user-id="account.uid"
                  :verified="account.verified"
                  :is-default="account.isDefault"
                  :ownership="account.ownership"
                  :owner-name="account.ownerName"
                />
              </SelectItem>
            </SelectContent>
          </Select>
          <p v-if="accountOptions.length === 0" class="col-start-2 text-xs text-muted-foreground">
            {{ t("deckRecommend.form.noAccount") }}
            <RouterLink :to="{ name: 'user.gameAccountBindings' }" class="text-primary underline-offset-4 hover:underline">
              {{ t("deckRecommend.form.bindAccount") }}
            </RouterLink>
          </p>
        </div>

        <div class="grid min-w-0 grid-cols-[5.5rem_minmax(0,1fr)] items-center gap-x-3 gap-y-1">
          <Label id="deck-data-region-label" for="deck-data-region" class="text-sm leading-tight font-normal text-muted-foreground">{{ t("deckRecommend.form.dataRegion") }}</Label>
          <Select id="deck-data-region" :model-value="dataRegion" @update:model-value="updateDataRegion">
            <SelectTrigger class="w-full" aria-labelledby="deck-data-region-label">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem v-for="option in SEKAI_REGION_OPTIONS" :key="option.value" :value="option.value">
                {{ resolveSekaiRegionLabel(option.value, t) }}
              </SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div v-if="showRecommendTargetSelect" class="grid min-w-0 grid-cols-[5.5rem_minmax(0,1fr)] items-center gap-x-3 gap-y-1">
          <Label id="deck-target-label" for="deck-target" class="text-sm leading-tight font-normal text-muted-foreground">{{ t("deckRecommend.form.target") }}</Label>
          <Select id="deck-target" :model-value="activeRecommendTarget" @update:model-value="updateRecommendTarget">
            <SelectTrigger class="w-full" aria-labelledby="deck-target-label">
              <SelectValue :key="`recommend-target-${recommendMode}-${activeRecommendTarget}-${locale}`">
                {{ activeRecommendTargetLabel }}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem v-for="option in recommendTargetOptions" :key="option.value" :value="option.value">
                {{ option.label }}
              </SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div v-if="showLiveTypeSelect" class="grid min-w-0 grid-cols-[5.5rem_minmax(0,1fr)] items-center gap-x-3 gap-y-1">
          <Label id="deck-live-type-label" for="deck-live-type" class="text-sm leading-tight font-normal text-muted-foreground">{{ t("deckRecommend.form.liveType") }}</Label>
          <Select
            id="deck-live-type"
            :model-value="activeLiveType"
            :disabled="running || isLiveTypeLocked"
            @update:model-value="updateLiveType"
          >
            <SelectTrigger class="w-full" aria-labelledby="deck-live-type-label">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem v-for="option in liveTypeOptions" :key="option.value" :value="option.value">
                {{ option.label }}
              </SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div v-if="showChallengeCharacterSelect" class="grid min-w-0 grid-cols-[5.5rem_minmax(0,1fr)] items-center gap-x-3 gap-y-1">
          <p class="text-sm leading-tight font-normal text-muted-foreground">{{ t("deckRecommend.form.character") }}</p>
          <CharacterSelect
            v-model="selectedCharacterId"
            :region="dataRegion"
            :disabled="!dataReady || characterOptionsLoading"
          />
        </div>
      </div>
    </div>

    <div class="grid min-w-0 grid-cols-1 gap-3 border-t border-border/60 pt-4">
      <h2 class="text-sm font-semibold">
        {{ t("deckRecommend.form.music") }}
      </h2>
      <MusicSelect
        v-model="selectedMusicId"
        v-model:difficulty-value="selectedDifficulty"
        :region="dataRegion"
        :disabled="!dataReady"
      />
    </div>

    <div v-if="showEventConditionSection" class="grid min-w-0 grid-cols-1 gap-3 border-t border-border/60 pt-4">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <h2 class="text-sm font-semibold">
          {{ t("deckRecommend.options.eventCondition.title") }}
        </h2>
        <label for="deck-event-simulation" class="flex shrink-0 items-center gap-2 text-sm">
          <span>{{ t("deckRecommend.options.eventSimulation.title") }}</span>
          <Switch
            id="deck-event-simulation"
            v-model="eventSimulationEnabled"
            class="shrink-0"
            :disabled="running || !isEventSimulationAvailable"
          />
        </label>
      </div>
      <div class="grid min-w-0 grid-cols-1 gap-3 @3xl:grid-cols-2">
        <div class="grid min-w-0 grid-cols-1 content-start gap-2">
          <p class="text-sm leading-tight font-normal text-muted-foreground">{{ t("deckRecommend.form.event") }}</p>
          <EventSelect
            v-model="selectedEventId"
            v-model:event-type="selectedEventType"
            :region="dataRegion"
            :disabled="!dataReady || isEventSimulationActive"
          />
          <p v-if="isEventSimulationActive" class="text-xs text-muted-foreground">
            {{ t("deckRecommend.options.eventSimulation.realEventDisabled") }}
          </p>
        </div>

        <div v-if="showWorldBloomCharacterSelect" class="grid min-w-0 grid-cols-[5.5rem_minmax(0,1fr)] items-center gap-x-3 gap-y-1">
          <p class="text-sm leading-tight font-normal text-muted-foreground">{{ t("deckRecommend.form.character") }}</p>
          <CharacterSelect
            v-model="selectedCharacterId"
            :region="dataRegion"
            :allowed-character-ids="characterSelectAllowedIds"
            :allow-none-option="worldBloomCharacterSelectAllowNone"
            :disabled="!dataReady || !worldBloomChaptersKnown"
          />
          <CatalogInlineError class="col-start-2" :state="worldBloomChapters" :message="t('deckRecommend.select.chaptersLoadError')" />
        </div>
      </div>
      <p v-if="!isEventSimulationAvailable" class="text-xs text-muted-foreground">
        {{ t("deckRecommend.options.eventSimulation.unavailable") }}
      </p>
      <div v-else-if="eventSimulationEnabled" class="grid min-w-0 grid-cols-1 gap-x-6 gap-y-2 @3xl:grid-cols-2">
        <div class="grid min-w-0 grid-cols-[5.5rem_minmax(0,1fr)] items-center gap-x-3 gap-y-1">
          <Label id="deck-simulation-type-label" for="deck-simulation-type" class="text-sm leading-tight font-normal text-muted-foreground">
            {{ t("deckRecommend.options.eventSimulation.type") }}
          </Label>
          <Select
            id="deck-simulation-type"
            :model-value="simulatedEventMode"
            :disabled="running"
            @update:model-value="updateEventSimulationMode"
          >
            <SelectTrigger class="w-full" aria-labelledby="deck-simulation-type-label">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem v-for="option in eventSimulationModeOptions" :key="option.value" :value="option.value">
                {{ option.label }}
              </SelectItem>
            </SelectContent>
          </Select>
        </div>

        <template v-if="!isWorldBloomSimulation">
          <div v-if="!isMemoryEventSimulation" class="grid min-w-0 grid-cols-[5.5rem_minmax(0,1fr)] items-center gap-x-3 gap-y-1">
            <Label id="deck-simulation-attr-label" for="deck-simulation-attr" class="text-sm leading-tight font-normal text-muted-foreground">
              {{ t("deckRecommend.options.eventSimulation.attr") }}
            </Label>
            <Select
              id="deck-simulation-attr"
              :model-value="simulatedEventAttr"
              :disabled="running"
              @update:model-value="updateSimulatedEventAttr"
            >
              <SelectTrigger class="w-full" aria-labelledby="deck-simulation-attr-label">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem v-for="option in eventAttrOptions" :key="option.value" :value="option.value">
                  {{ option.label }}
                </SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div class="grid min-w-0 grid-cols-[5.5rem_minmax(0,1fr)] items-center gap-x-3 gap-y-1">
            <Label id="deck-simulation-unit-label" for="deck-simulation-unit" class="text-sm leading-tight font-normal text-muted-foreground">
              {{ t("deckRecommend.options.eventSimulation.unit") }}
            </Label>
            <Select
              id="deck-simulation-unit"
              :model-value="simulatedEventUnit"
              :disabled="running"
              @update:model-value="updateSimulatedEventUnit"
            >
              <SelectTrigger class="w-full" aria-labelledby="deck-simulation-unit-label">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem v-for="option in eventUnitOptions" :key="option.value" :value="option.value">
                  {{ option.label }}
                </SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div
            v-if="isCustomBonusSimulation"
            class="col-span-full grid min-w-0 grid-cols-1 gap-2 rounded-lg bg-muted/40 p-3"
          >
            <div class="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div class="space-y-1">
                <p class="text-sm font-medium">{{ t("deckRecommend.options.eventSimulation.customBonusTitle") }}</p>
                <p class="text-xs leading-5 text-muted-foreground">
                  {{ t("deckRecommend.options.eventSimulation.customBonusSummary", { count: customBonusCharacterIds.length }) }}
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                class="shrink-0"
                :disabled="running || !dataReady"
                @click="customBonusSimulationDialogOpen = true"
              >
                <LucideSettings2 class="mr-2 size-4" aria-hidden="true" />
                {{ t("deckRecommend.options.eventSimulation.customBonusConfigure") }}
              </Button>
            </div>
          </div>
        </template>

        <template v-else>
          <div class="grid min-w-0 grid-cols-[5.5rem_minmax(0,1fr)] items-center gap-x-3 gap-y-1">
            <Label id="deck-world-bloom-turn-label" for="deck-world-bloom-turn" class="text-sm leading-tight font-normal text-muted-foreground">
              {{ t("deckRecommend.options.eventSimulation.worldBloomTurn") }}
            </Label>
            <Select
              id="deck-world-bloom-turn"
              :model-value="simulatedWorldBloomTurn"
              :disabled="running"
              @update:model-value="updateSimulatedWorldBloomTurn"
            >
              <SelectTrigger class="w-full" aria-labelledby="deck-world-bloom-turn-label">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem v-for="option in worldBloomTurnOptions" :key="option.value" :value="option.value">
                  {{ option.label }}
                </SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div class="grid min-w-0 grid-cols-[5.5rem_minmax(0,1fr)] items-center gap-x-3 gap-y-1">
            <p class="text-sm leading-tight font-normal text-muted-foreground">{{ t("deckRecommend.options.eventSimulation.worldBloomCharacter") }}</p>
            <CharacterSelect
              v-model="simulatedWorldBloomCharacterId"
              :region="dataRegion"
              :disabled="running || !dataReady || characterOptionsLoading"
            />
          </div>
        </template>
      </div>
      <p v-if="hasEventSimulationError" class="text-xs text-destructive">
        {{ eventSimulationErrorMessage }}
      </p>
      <p v-else-if="isEventSimulationActive && isMemoryEventSimulation" class="text-xs text-muted-foreground">
        {{ t("deckRecommend.options.eventSimulation.memoryEventHint") }}
      </p>
    </div>

    <div v-if="showBonusTargetsInput" class="grid min-w-0 grid-cols-1 gap-3 border-t border-border/60 pt-4">
      <h2 class="text-sm font-semibold">
        {{ t("deckRecommend.options.bonus.title") }}
      </h2>
      <div class="grid min-w-0 grid-cols-1 gap-2 @lg:max-w-96">
        <Label for="deck-recommend-bonus-targets">{{ t("deckRecommend.form.bonusTargets") }}</Label>
        <Input
          id="deck-recommend-bonus-targets"
          v-model="bonusTargetsInput"
          inputmode="numeric"
          :aria-invalid="hasBonusTargetsError || undefined"
          :placeholder="t('deckRecommend.form.bonusTargetsPlaceholder')"
          :disabled="running"
        />
      </div>
      <p
        v-if="hasBonusTargetsError"
        class="text-xs text-destructive"
      >
        {{ t("deckRecommend.form.bonusTargetsInvalid") }}
      </p>
    </div>
  </section>
</template>
