<script setup lang="ts">
import { computed } from "vue"
import { useI18n } from "vue-i18n"
import type { AcceptableValue } from "reka-ui"
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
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
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import AreaItemOverrideList from "./AreaItemOverrideList.vue"
import CharacterRankOverrideList from "./CharacterRankOverrideList.vue"
import MysekaiFixtureBonusOverrideList from "./MysekaiFixtureBonusOverrideList.vue"
import MysekaiGateOverrideList from "./MysekaiGateOverrideList.vue"
import SingleCardOverrideTable from "./SingleCardOverrideTable.vue"
import TemporaryOverridePanel from "./TemporaryOverridePanel.vue"
import { useDeckRecommendFormContext } from "../composables/deck-recommend-form-context"

const open = defineModel<boolean>("open", { required: true })

const { t } = useI18n()
const {
  running,
  dataReady,
  cardOptions,
  skillOrderStrategy,
  skillOrderStrategyOptions,
  updateSkillOrderStrategy,
  skillReferenceStrategy,
  skillReferenceStrategyOptions,
  updateSkillReferenceStrategy,
  showSpecificSkillOrderInput,
  specificSkillOrderInput,
  hasSpecificSkillOrderError,
  keepAfterTrainingState,
  supportMasterMax,
  supportSkillMax,
  areaItemOverrideOpen,
  areaItemOverrideSections,
  areaItemLevelOverrideInputs,
  areaItemLevelOverrides,
  clearAreaItemLevelOverrides,
  characterRankOverrideOpen,
  characterRankOptions,
  characterRankOverrideInputs,
  characterRankOverrides,
  clearCharacterRankOverrides,
  mysekaiGateOverrideOpen,
  mysekaiGateOptions,
  mysekaiGateLevelOverrideInputs,
  mysekaiGateLevelOverrides,
  clearMysekaiGateLevelOverrides,
  mysekaiFixtureBonusOverrideOpen,
  mysekaiFixtureBonusCharacterOptions,
  mysekaiFixtureBonusRateComboboxOptions,
  mysekaiFixtureBonusMaxRateLabel,
  mysekaiFixtureBonusRateOverrideInputs,
  mysekaiFixtureBonusRateOverrides,
  clearMysekaiFixtureBonusRateOverrides,
  algorithmOptions,
  isAlgorithmSelected,
  isAlgorithmDisabled,
  toggleAlgorithm,
  activeAlgorithms,
  executionMode,
  updateExecutionMode,
  executionModeOptions,
  executionModeLimitedHint,
  resultLimitInput,
  engineTimeoutMsInput,
  resultLimitInvalid,
  engineTimeoutInvalid,
  singleCardOverrides,
} = useDeckRecommendFormContext()

const selectedAlgorithmValues = computed(() =>
  algorithmOptions.value.filter((option) => isAlgorithmSelected(option.value)).map((option) => option.value))

/** Chips report the whole selection; forward the changed entries to the existing toggle. */
function setAlgorithms(value: AcceptableValue | AcceptableValue[] | undefined) {
  const next = new Set(Array.isArray(value) ? value.map(String) : value == null ? [] : [String(value)])
  for (const option of algorithmOptions.value) {
    const selected = next.has(option.value)
    if (selected !== isAlgorithmSelected(option.value)) {
      toggleAlgorithm(option.value, selected)
    }
  }
}
</script>

<template>
            <Dialog v-model:open="open">
              <!-- Phones: the whole screen, since this is a page's worth of settings. -->
              <DialogContent
                class="top-0 left-0 h-dvh max-h-none max-w-none translate-x-0 translate-y-0 rounded-none border-0 sm:top-[50%] sm:left-[50%] sm:h-auto sm:max-h-[85dvh] sm:max-w-2xl sm:translate-x-[-50%] sm:translate-y-[-50%] sm:rounded-xl sm:border lg:max-w-4xl xl:max-w-5xl"
                :description="t('deckRecommend.layers.expert.description')"
              >
                <DialogHeader>
                  <DialogTitle>{{ t("deckRecommend.layers.expert.title") }}</DialogTitle>
                </DialogHeader>
                <DialogBody class="@container min-w-0 gap-0 divide-y divide-border/60 py-0">
                    <section class="grid min-w-0 grid-cols-1 gap-3 py-4">
                      <div class="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
                        <h3 class="text-sm font-medium">{{ t("deckRecommend.form.algorithm") }}</h3>
                        <div class="flex items-center gap-1.5">
                          <Label id="deck-execution-mode-label" for="deck-execution-mode" class="text-xs text-muted-foreground">
                            {{ t("deckRecommend.form.executionMode") }}
                          </Label>
                          <Select
                            id="deck-execution-mode"
                            :model-value="executionMode"
                            :disabled="running || activeAlgorithms.length <= 1"
                            @update:model-value="updateExecutionMode"
                          >
                            <SelectTrigger size="sm" class="h-7 gap-1 px-2 text-xs" aria-labelledby="deck-execution-mode-label">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem v-for="option in executionModeOptions" :key="option.value" :value="option.value">
                                {{ option.label }}
                              </SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                      </div>
                      <ToggleGroup
                        type="multiple"
                        variant="chip"
                        size="sm"
                        :model-value="selectedAlgorithmValues"
                        :disabled="isAlgorithmDisabled()"
                        :aria-label="t('deckRecommend.form.algorithm')"
                        class="min-h-9"
                        @update:model-value="setAlgorithms"
                      >
                        <ToggleGroupItem v-for="option in algorithmOptions" :key="option.value" :value="option.value">
                          {{ option.label }}
                        </ToggleGroupItem>
                      </ToggleGroup>
                      <p class="text-xs leading-5 text-muted-foreground">
                        {{ executionModeLimitedHint ?? t("deckRecommend.form.algorithmHint") }}
                      </p>
                    </section>

                    <section class="grid min-w-0 grid-cols-1 gap-3 py-4">
                      <h3 class="text-sm font-medium">{{ t("deckRecommend.options.random.title") }}</h3>
                      <div class="grid min-w-0 grid-cols-1 gap-3 @3xl:grid-cols-[minmax(0,1fr)_minmax(280px,0.75fr)]">
                        <div class="@container grid min-w-0 grid-cols-1 content-start gap-3">
                          <h4 class="text-sm font-medium">{{ t("deckRecommend.options.random.skillGroup") }}</h4>
                          <div class="grid min-w-0 grid-cols-1 gap-3 @md:grid-cols-2">
                            <div class="grid min-w-0 grid-cols-1 gap-2">
                              <Label id="deck-skill-order-label" for="deck-skill-order">
                                {{ t("deckRecommend.options.random.skillOrder") }}
                              </Label>
                              <Select id="deck-skill-order" :model-value="skillOrderStrategy" :disabled="running" @update:model-value="updateSkillOrderStrategy">
                                <SelectTrigger class="w-full" aria-labelledby="deck-skill-order-label">
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem v-for="option in skillOrderStrategyOptions" :key="option.value" :value="option.value">
                                    {{ option.label }}
                                  </SelectItem>
                                </SelectContent>
                              </Select>
                            </div>
                            <div class="grid min-w-0 grid-cols-1 gap-2">
                              <Label id="deck-skill-reference-label" for="deck-skill-reference">
                                {{ t("deckRecommend.options.random.skillReference") }}
                              </Label>
                              <Select id="deck-skill-reference" :model-value="skillReferenceStrategy" :disabled="running" @update:model-value="updateSkillReferenceStrategy">
                                <SelectTrigger class="w-full" aria-labelledby="deck-skill-reference-label">
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem v-for="option in skillReferenceStrategyOptions" :key="option.value" :value="option.value">
                                    {{ option.label }}
                                  </SelectItem>
                                </SelectContent>
                              </Select>
                            </div>
                            <div v-if="showSpecificSkillOrderInput" class="grid min-w-0 grid-cols-1 gap-2 @md:col-span-2">
                              <Label for="deck-recommend-specific-skill-order">{{ t("deckRecommend.options.random.specificSkillOrder") }}</Label>
                              <Input
                                id="deck-recommend-specific-skill-order"
                                v-model="specificSkillOrderInput"
                                inputmode="numeric"
                                :placeholder="t('deckRecommend.options.random.specificSkillOrderPlaceholder')"
                                :aria-invalid="hasSpecificSkillOrderError || undefined"
                                :disabled="running"
                              />
                              <p v-if="hasSpecificSkillOrderError" class="text-xs text-destructive">
                                {{ t("deckRecommend.options.random.specificSkillOrderInvalid") }}
                              </p>
                              <p v-else class="text-xs text-muted-foreground">
                                {{ t("deckRecommend.options.random.specificSkillOrderHint") }}
                              </p>
                            </div>
                          </div>
                          <label for="deck-keep-training-state" class="flex items-center justify-between gap-3 text-sm">
                            <span class="min-w-0 space-y-1">
                              <span class="block font-medium">{{ t("deckRecommend.options.random.keepAfterTrainingState") }}</span>
                              <span class="block text-xs leading-5 text-muted-foreground">
                                {{ t("deckRecommend.options.random.keepAfterTrainingStateDescription") }}
                              </span>
                            </span>
                            <Switch id="deck-keep-training-state" v-model="keepAfterTrainingState" :disabled="running" />
                          </label>
                        </div>

                        <div class="grid min-w-0 grid-cols-1 content-start gap-3">
                          <h4 class="text-sm font-medium">{{ t("deckRecommend.options.random.supportGroup") }}</h4>
                          <label for="deck-support-master-max" class="flex min-h-9 items-center justify-between gap-3 text-sm">
                            <span class="min-w-0 font-medium">{{ t("deckRecommend.options.random.supportMasterMax") }}</span>
                            <Switch id="deck-support-master-max" v-model="supportMasterMax" :disabled="running" />
                          </label>
                          <label for="deck-support-skill-max" class="flex min-h-9 items-center justify-between gap-3 text-sm">
                            <span class="min-w-0 font-medium">{{ t("deckRecommend.options.random.supportSkillMax") }}</span>
                            <Switch id="deck-support-skill-max" v-model="supportSkillMax" :disabled="running" />
                          </label>
                        </div>
                      </div>
                    </section>

                    <TemporaryOverridePanel
                      v-model:open="areaItemOverrideOpen"
                      :title="t('deckRecommend.options.areaItemOverride.title')"
                      :selected-count="areaItemLevelOverrides.length"
                      :selected-count-label="t('deckRecommend.options.areaItemOverride.selectedCount', { count: areaItemLevelOverrides.length })"
                      :priority-hint="t('deckRecommend.options.areaItemOverride.priorityHint')"
                      :clear-label="t('deckRecommend.options.areaItemOverride.clear')"
                      :clear-disabled="running"
                      @clear="clearAreaItemLevelOverrides"
                    >
                      <AreaItemOverrideList
                        v-model="areaItemLevelOverrideInputs"
                        :sections="areaItemOverrideSections"
                        :disabled="running"
                      />
                    </TemporaryOverridePanel>

                    <TemporaryOverridePanel
                      v-model:open="characterRankOverrideOpen"
                      :title="t('deckRecommend.options.characterRankOverride.title')"
                      :selected-count="characterRankOverrides.length"
                      :selected-count-label="t('deckRecommend.options.characterRankOverride.selectedCount', { count: characterRankOverrides.length })"
                      :priority-hint="t('deckRecommend.options.characterRankOverride.priorityHint')"
                      :clear-label="t('deckRecommend.options.characterRankOverride.clear')"
                      :clear-disabled="running"
                      @clear="clearCharacterRankOverrides"
                    >
                      <CharacterRankOverrideList
                        v-model="characterRankOverrideInputs"
                        :characters="characterRankOptions"
                        :disabled="running"
                      />
                    </TemporaryOverridePanel>

                    <TemporaryOverridePanel
                      v-model:open="mysekaiGateOverrideOpen"
                      :title="t('deckRecommend.options.mysekaiGateOverride.title')"
                      :selected-count="mysekaiGateLevelOverrides.length"
                      :selected-count-label="t('deckRecommend.options.mysekaiGateOverride.selectedCount', { count: mysekaiGateLevelOverrides.length })"
                      :priority-hint="t('deckRecommend.options.mysekaiGateOverride.priorityHint')"
                      :clear-label="t('deckRecommend.options.mysekaiGateOverride.clear')"
                      :clear-disabled="running"
                      @clear="clearMysekaiGateLevelOverrides"
                    >
                      <MysekaiGateOverrideList
                        v-model="mysekaiGateLevelOverrideInputs"
                        :gates="mysekaiGateOptions"
                        :disabled="running"
                      />
                    </TemporaryOverridePanel>

                    <TemporaryOverridePanel
                      v-model:open="mysekaiFixtureBonusOverrideOpen"
                      :title="t('deckRecommend.options.mysekaiFixtureBonusOverride.title')"
                      :selected-count="mysekaiFixtureBonusRateOverrides.length"
                      :selected-count-label="t('deckRecommend.options.mysekaiFixtureBonusOverride.selectedCount', { count: mysekaiFixtureBonusRateOverrides.length })"
                      :priority-hint="t('deckRecommend.options.mysekaiFixtureBonusOverride.priorityHint')"
                      :clear-label="t('deckRecommend.options.mysekaiFixtureBonusOverride.clear')"
                      :clear-disabled="running"
                      @clear="clearMysekaiFixtureBonusRateOverrides"
                    >
                      <MysekaiFixtureBonusOverrideList
                        v-model="mysekaiFixtureBonusRateOverrideInputs"
                        :characters="mysekaiFixtureBonusCharacterOptions"
                        :options="mysekaiFixtureBonusRateComboboxOptions"
                        :max-rate-label="mysekaiFixtureBonusMaxRateLabel"
                        :disabled="running"
                      />
                    </TemporaryOverridePanel>

                    <section class="grid min-w-0 grid-cols-1 gap-3 py-4">
                      <h3 class="text-sm font-medium">{{ t("deckRecommend.options.engine.title") }}</h3>
                      <div class="grid min-w-0 grid-cols-1 gap-3 @md:grid-cols-2">
                        <div class="grid min-w-0 grid-cols-1 gap-2">
                          <Label for="deck-recommend-result-limit">{{ t("deckRecommend.options.engine.resultLimit") }}</Label>
                          <Input
                            id="deck-recommend-result-limit"
                            v-model="resultLimitInput"
                            type="text"
                            inputmode="numeric"
                            :placeholder="t('deckRecommend.options.engine.resultLimitPlaceholder')"
                            :aria-invalid="resultLimitInvalid || undefined"
                            :disabled="running"
                          />
                        </div>
                        <div class="grid min-w-0 grid-cols-1 gap-2">
                          <Label for="deck-recommend-engine-timeout">{{ t("deckRecommend.options.engine.timeoutMs") }}</Label>
                          <Input
                            id="deck-recommend-engine-timeout"
                            v-model="engineTimeoutMsInput"
                            type="text"
                            inputmode="numeric"
                            :placeholder="t('deckRecommend.options.engine.timeoutMsPlaceholder')"
                            :aria-invalid="engineTimeoutInvalid || undefined"
                            :disabled="running"
                          />
                        </div>
                      </div>
                      <p v-if="resultLimitInvalid || engineTimeoutInvalid" class="text-xs text-destructive">
                        {{ t("deckRecommend.options.engine.invalid") }}
                      </p>
                    </section>

                    <section class="grid min-w-0 grid-cols-1 gap-3 py-4">
                      <div class="space-y-1">
                        <h3 class="text-sm font-medium">{{ t("deckRecommend.singleCard.title") }}</h3>
                        <p class="text-xs leading-5 text-muted-foreground">{{ t("deckRecommend.singleCard.description") }}</p>
                      </div>
                      <SingleCardOverrideTable
                        v-model="singleCardOverrides"
                        :card-options="cardOptions"
                        :disabled="running || !dataReady"
                      />
                    </section>
                </DialogBody>
              </DialogContent>
            </Dialog>
</template>
