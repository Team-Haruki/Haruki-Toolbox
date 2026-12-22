<script setup lang="ts">
import { computed, toRef } from "vue"
import type { AcceptableValue } from "reka-ui"
import { useI18n } from "vue-i18n"
import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { isKnownCharacterId, KNOWN_VIRTUAL_SINGER_IDS } from "@/shared/sekai/rules/roster"
import type { SekaiRegion } from "@/types"
import {
  DECK_RECOMMEND_SUPPORT_UNITS,
  type DeckRecommendSupportUnitType,
} from "../lib/recommend-options"
import { useCharacterOptions } from "../composables/useCharacterOptions"
import CatalogInlineError from "@/shared/components/catalog/CatalogInlineError.vue"
import SekaiImage from "@/shared/components/SekaiImage.vue"

const props = defineProps<{
  modelValue: readonly number[]
  supportUnits: Readonly<Record<string, DeckRecommendSupportUnitType>>
  region: SekaiRegion
  disabled?: boolean
}>()

const emit = defineEmits<{
  "update:modelValue": [value: number[]]
  "update:supportUnits": [value: Record<string, DeckRecommendSupportUnitType>]
}>()

const { t } = useI18n()
const regionRef = toRef(props, "region")
const { options: rosterOptions, state } = useCharacterOptions(regionRef)
const { loading } = state

/** The deck engine skips every card of a character it does not know, so a bonus for one could do nothing. */
const options = computed(() => rosterOptions.value.filter((option) => isKnownCharacterId(option.id)))

const selectedIds = computed(() => props.modelValue ?? [])
const selectedIdSet = computed(() => new Set(selectedIds.value))
const supportUnitOptions = computed(() =>
  DECK_RECOMMEND_SUPPORT_UNITS.map((value) => ({
    value,
    label: t(`deckRecommend.eventUnits.${value}`),
  })),
)
const supportCharacterOptions = computed(() =>
  options.value.filter((option) => selectedIdSet.value.has(option.id) && KNOWN_VIRTUAL_SINGER_IDS.has(option.id)),
)

function isSelected(characterId: number) {
  return selectedIdSet.value.has(characterId)
}

function toggleCharacter(characterId: number, checked: boolean) {
  const next = new Set(selectedIds.value)
  if (checked) {
    next.add(characterId)
  } else {
    next.delete(characterId)
  }

  const orderedIds = options.value
    .map((option) => option.id)
    .filter((id) => next.has(id))
  emit("update:modelValue", orderedIds)
  emit("update:supportUnits", filterSupportUnits(props.supportUnits, orderedIds))
}

function updateSupportUnit(characterId: number, value: AcceptableValue) {
  const next = { ...props.supportUnits }
  const key = String(characterId)
  if (value === "none") {
    delete next[key]
  } else if (typeof value === "string" && isSupportUnit(value)) {
    next[key] = value
  }

  emit("update:supportUnits", filterSupportUnits(next, selectedIds.value))
}

function filterSupportUnits(
  value: Readonly<Record<string, DeckRecommendSupportUnitType>>,
  allowedCharacterIds: readonly number[],
) {
  const allowedIds = new Set(allowedCharacterIds)
  const result: Record<string, DeckRecommendSupportUnitType> = {}
  for (const [characterId, unit] of Object.entries(value)) {
    const id = Number(characterId)
    if (allowedIds.has(id) && KNOWN_VIRTUAL_SINGER_IDS.has(id) && isSupportUnit(unit)) {
      result[String(id)] = unit
    }
  }
  return result
}

function isSupportUnit(value: string): value is DeckRecommendSupportUnitType {
  return DECK_RECOMMEND_SUPPORT_UNITS.includes(value as DeckRecommendSupportUnitType)
}
</script>

<template>
  <div class="grid gap-3">
    <div class="grid max-h-72 gap-2 overflow-y-auto sm:grid-cols-2 xl:grid-cols-3">
      <label
        v-for="option in options"
        :key="option.id"
        :for="`custom-bonus-character-${option.id}`"
        class="flex min-w-0 items-center gap-2 rounded-md bg-muted/40 px-2 py-1.5 text-sm transition-colors hover:bg-muted/70"
      >
        <Checkbox
          :id="`custom-bonus-character-${option.id}`"
          :model-value="isSelected(option.id)"
          :disabled="props.disabled || loading"
          @update:model-value="checked => toggleCharacter(option.id, checked === true)"
        />
        <SekaiImage :src="option.iconUrl" aria-hidden="true" class="size-6 rounded-sm object-cover" />
        <span class="min-w-0 truncate">{{ option.label }}</span>
      </label>
    </div>
    <CatalogInlineError :state="state" :message="t('deckRecommend.select.loadError')" />
    <p v-if="state.error.value == null" class="text-xs text-muted-foreground">
      <template v-if="loading">
        {{ t("deckRecommend.select.loading") }}
      </template>
      <template v-else>
        {{ t("deckRecommend.form.customBonusSelectedCount", { count: selectedIds.length }) }}
      </template>
    </p>

    <div class="grid gap-2">
      <p class="text-sm font-medium">{{ t("deckRecommend.form.customBonusSupportUnits") }}</p>
      <div v-if="supportCharacterOptions.length > 0" class="grid gap-2 sm:grid-cols-2">
        <div
          v-for="option in supportCharacterOptions"
          :key="option.id"
          class="grid gap-2 rounded-md bg-muted/40 p-2"
        >
          <div class="flex min-w-0 items-center gap-2 text-sm">
            <SekaiImage :src="option.iconUrl" aria-hidden="true" class="size-6 rounded-sm object-cover" />
            <span class="min-w-0 truncate">{{ option.label }}</span>
          </div>
          <Label
            :id="`custom-bonus-support-${option.id}-label`"
            :for="`custom-bonus-support-${option.id}`"
            class="sr-only"
          >
            {{ t("deckRecommend.form.customBonusSupportUnits") }} · {{ option.label }}
          </Label>
          <Select
            :id="`custom-bonus-support-${option.id}`"
            :model-value="props.supportUnits[String(option.id)] ?? 'none'"
            :disabled="props.disabled || loading"
            @update:model-value="value => updateSupportUnit(option.id, value)"
          >
            <SelectTrigger class="w-full" :aria-labelledby="`custom-bonus-support-${option.id}-label`">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="none">
                {{ t("deckRecommend.form.customBonusAttrNone") }}
              </SelectItem>
              <SelectItem v-for="unit in supportUnitOptions" :key="unit.value" :value="unit.value">
                {{ unit.label }}
              </SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>
      <p v-else class="text-xs text-muted-foreground">
        {{ t("deckRecommend.form.customBonusSupportUnitsEmpty") }}
      </p>
    </div>
  </div>
</template>
