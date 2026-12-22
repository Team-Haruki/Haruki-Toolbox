import { computed, watch, type Ref } from "vue"
import type { AcceptableValue } from "reka-ui"
import { useI18n } from "vue-i18n"
import type { LazyOverrideComboboxOption } from "../components/LazyOverrideCombobox.vue"
import {
  buildDeckRecommendAreaItemOptions,
  DECK_RECOMMEND_AREA_ITEM_KINDS,
  type DeckRecommendAreaItemKind,
  type DeckRecommendAreaItemOption,
} from "../lib/area-item-options"
import {
  buildCharacterRankOptions,
  buildMysekaiGateOptions,
  type CharacterOption,
} from "../lib/master-options"
import {
  buildFixtureBonusRateValues,
  isValidFixtureBonusRate,
  MYSEKAI_FIXTURE_BONUS_RATE_MAX,
} from "../lib/recommend-form-utils"
import type { NumericInputValue } from "../lib/form-fields"
import type { DeckLevelLimits } from "../lib/run-settings"
import { resolveMaxAreaItemLevel } from "../lib/user-data-preparation"
import type { DeckFormRefs } from "./useDeckFormState"
import { useClampedOverrideInputs } from "./useClampedOverrideInputs"

export type AreaItemOverrideAreaGroup = {
  key: string
  label: string
  items: DeckRecommendAreaItemOption[]
}
export type AreaItemOverrideSection = {
  kind: DeckRecommendAreaItemKind
  label: string
  areas: AreaItemOverrideAreaGroup[]
}

/** The form fields this part of the page edits. */
type DataOverrideFields = Pick<DeckFormRefs,
  | "areaItemLevelInput" | "areaItemLevelOverrideInputs"
  | "characterRankInput" | "characterRankOverrideInputs"
  | "mysekaiGateLevelInput" | "mysekaiGateLevelOverrideInputs"
  | "mysekaiFixtureBonusRateInput" | "mysekaiFixtureBonusRateOverrideInputs"
>

/**
 * The temporary data overrides of the deck form (area item levels, character
 * ranks, MySekai gate levels and fixture bonus rates): what the region offers
 * for them, and the watchers that keep the fields within it.
 */
export function useDeckRecommendDataOverrides(input: {
  fields: DataOverrideFields
  cardOptionMasterData: Ref<Record<string, unknown> | null>
  runnerMasterData: Ref<Record<string, unknown> | null>
  characterOptions: Ref<CharacterOption[]>
}) {
  const { t, locale } = useI18n()
  const { fields, cardOptionMasterData, runnerMasterData } = input
  const { characterOptions: mysekaiFixtureBonusCharacterOptions } = input

  const areaItemOptions = computed(() =>
    buildDeckRecommendAreaItemOptions(cardOptionMasterData.value ?? runnerMasterData.value),
  )
  const characterRankOptions = computed(() =>
    buildCharacterRankOptions(cardOptionMasterData.value ?? runnerMasterData.value),
  )
  const mysekaiGateOptions = computed(() =>
    buildMysekaiGateOptions(cardOptionMasterData.value ?? runnerMasterData.value),
  )
  // A maximum of 0 is one that is not known yet: the region's data is still being read.
  const areaItemMaxLevel = computed(() =>
    resolveMaxAreaItemLevel((runnerMasterData.value ?? cardOptionMasterData.value)?.areaItemLevels) ?? 0,
  )
  const characterRankMax = computed(() =>
    Math.max(0, ...characterRankOptions.value.map((option) => option.maxRank)),
  )
  const mysekaiGateMaxLevel = computed(() =>
    Math.max(0, ...mysekaiGateOptions.value.map((option) => option.maxLevel)),
  )
  const limits = computed<DeckLevelLimits>(() => ({
    areaItemLevel: areaItemMaxLevel.value || undefined,
    characterRank: characterRankMax.value || undefined,
    mysekaiGateLevel: mysekaiGateMaxLevel.value || undefined,
  }))

  const areaItemLevelOverrides = useClampedOverrideInputs({
    inputs: fields.areaItemLevelOverrideInputs,
    options: areaItemOptions,
    max: (option) => option.maxLevel,
  })
  const characterRankOverrides = useClampedOverrideInputs({
    inputs: fields.characterRankOverrideInputs,
    options: characterRankOptions,
    max: (option) => option.maxRank,
  })
  const mysekaiGateLevelOverrides = useClampedOverrideInputs({
    inputs: fields.mysekaiGateLevelOverrideInputs,
    options: mysekaiGateOptions,
    max: (option) => option.maxLevel,
  })
  const mysekaiFixtureBonusRateOverrides = useClampedOverrideInputs({
    inputs: fields.mysekaiFixtureBonusRateOverrideInputs,
    options: mysekaiFixtureBonusCharacterOptions,
    min: 0,
    max: () => MYSEKAI_FIXTURE_BONUS_RATE_MAX,
  })

  keepLevelWithin(fields.areaItemLevelInput, areaItemMaxLevel)
  keepLevelWithin(fields.characterRankInput, characterRankMax)
  keepLevelWithin(fields.mysekaiGateLevelInput, mysekaiGateMaxLevel)

  const areaItemOverrideSections = computed<AreaItemOverrideSection[]>(() =>
    DECK_RECOMMEND_AREA_ITEM_KINDS
      .map((kind) => ({
        kind,
        label: t(`deckRecommend.options.areaItemOverride.kinds.${kind}`),
        areas: buildAreaItemOverrideAreaGroups(areaItemOptions.value.filter((item) => item.kind === kind)),
      }))
      .filter((section) => section.areas.length > 0),
  )
  const areaItemLevelOptions = computed(() => [
    {
      value: "default",
      label: t("deckRecommend.options.filters.areaItemLevelDefault"),
    },
    ...Array.from({ length: areaItemMaxLevel.value || 20 }, (_, index) => {
      const value = index + 1
      return {
        value: String(value),
        label: t("deckRecommend.options.filters.areaItemLevelOption", { value }),
      }
    }),
  ])
  const characterRankLevelOptions = computed(() => [
    {
      value: "default",
      label: t("deckRecommend.options.filters.characterRankDefault"),
    },
    ...Array.from({ length: characterRankMax.value }, (_, index) => {
      const value = index + 1
      return {
        value: String(value),
        label: t("deckRecommend.options.filters.characterRankOption", { value }),
      }
    }),
  ])
  const mysekaiGateLevelOptions = computed(() => [
    {
      value: "default",
      label: t("deckRecommend.options.filters.mysekaiGateLevelDefault"),
    },
    ...Array.from({ length: mysekaiGateMaxLevel.value }, (_, index) => {
      const value = index + 1
      return {
        value: String(value),
        label: t("deckRecommend.options.filters.mysekaiGateLevelOption", { value }),
      }
    }),
  ])
  const mysekaiFixtureBonusRateOptions = computed(() => [
    {
      value: "default",
      label: t("deckRecommend.options.filters.mysekaiFixtureBonusRateDefault"),
    },
    ...buildFixtureBonusRateValues().map((value) => ({
      value: String(value),
      label: formatFixtureBonusRate(value),
    })),
  ])
  const mysekaiFixtureBonusRateComboboxOptions = computed<LazyOverrideComboboxOption[]>(() =>
    mysekaiFixtureBonusRateOptions.value.map((option) => ({
      ...option,
      keywords: [option.value, option.label, option.value === "default" ? t("deckRecommend.options.mysekaiFixtureBonusOverride.default") : ""].filter(Boolean),
    })),
  )
  const mysekaiFixtureBonusMaxRateLabel = computed(() =>
    formatFixtureBonusRate(MYSEKAI_FIXTURE_BONUS_RATE_MAX),
  )
  function buildAreaItemOverrideAreaGroups(items: DeckRecommendAreaItemOption[]): AreaItemOverrideAreaGroup[] {
    const groups = new Map<number, DeckRecommendAreaItemOption[]>()
    for (const item of items) {
      groups.set(item.areaId, [...groups.get(item.areaId) ?? [], item])
    }

    return [...groups.entries()]
      .sort(([left], [right]) => left - right)
      .map(([areaId, areaItems]) => ({
        key: String(areaId),
        label: areaItemAreaLabel(areaItems[0]),
        items: areaItems,
      }))
  }

  function areaItemAreaLabel(item: DeckRecommendAreaItemOption | undefined) {
    if (!item) {
      return t("deckRecommend.options.areaItemOverride.areaFallback", { id: "-" })
    }

    const areaName = [item.areaName, item.areaSubName].filter(Boolean).join(" · ")
    return areaName || t("deckRecommend.options.areaItemOverride.areaFallback", { id: item.areaId })
  }

  function formatPercentValue(value: number) {
    return new Intl.NumberFormat(locale.value, {
      maximumFractionDigits: 2,
    }).format(value)
  }

  function formatFixtureBonusRate(value: number): string {
    return t("deckRecommend.options.filters.mysekaiFixtureBonusRateOption", {
      value: formatPercentValue(value / 10),
    })
  }

  return {
    characterRankOptions,
    mysekaiFixtureBonusCharacterOptions,
    mysekaiGateOptions,
    characterRankMax,
    mysekaiGateMaxLevel,
    /** The highest levels of the region, for checking the fields. */
    limits,
    areaItemLevelOverrides,
    characterRankOverrides,
    mysekaiGateLevelOverrides,
    mysekaiFixtureBonusRateOverrides,
    areaItemOverrideSections,
    areaItemLevelOptions,
    characterRankLevelOptions,
    mysekaiGateLevelOptions,
    mysekaiFixtureBonusRateComboboxOptions,
    mysekaiFixtureBonusMaxRateLabel,
    updateAreaItemLevelInput: levelUpdater(fields.areaItemLevelInput, areaItemMaxLevel),
    updateCharacterRankInput: levelUpdater(fields.characterRankInput, characterRankMax),
    updateMysekaiGateLevelInput: levelUpdater(fields.mysekaiGateLevelInput, mysekaiGateMaxLevel),
    updateMysekaiFixtureBonusRateInput: (value: AcceptableValue) => {
      if (value === "default") {
        fields.mysekaiFixtureBonusRateInput.value = ""
      } else if (typeof value === "string" && isValidFixtureBonusRate(Number(value))) {
        fields.mysekaiFixtureBonusRateInput.value = value
      }
    },
    clearAreaItemLevelOverrides: () => { fields.areaItemLevelOverrideInputs.value = {} },
    clearCharacterRankOverrides: () => { fields.characterRankOverrideInputs.value = {} },
    clearMysekaiGateLevelOverrides: () => { fields.mysekaiGateLevelOverrideInputs.value = {} },
    clearMysekaiFixtureBonusRateOverrides: () => { fields.mysekaiFixtureBonusRateOverrideInputs.value = {} },
  }
}

/** Lowers a level the region does not go up to. */
function keepLevelWithin(field: Ref<NumericInputValue>, max: Ref<number>) {
  watch(max, (maxLevel) => {
    const level = Number(field.value)
    if (maxLevel > 0 && Number.isInteger(level) && level > maxLevel) {
      field.value = String(maxLevel)
    }
  }, { immediate: true })
}

/** Takes a choice of a level select, where "default" is the account's own level. */
function levelUpdater(field: Ref<NumericInputValue>, max: Ref<number>) {
  return (value: AcceptableValue) => {
    if (value === "default") {
      field.value = ""
      return
    }
    const level = Number(value)
    if (typeof value === "string" && Number.isInteger(level) && level >= 1 && (max.value === 0 || level <= max.value)) {
      field.value = value
    }
  }
}
