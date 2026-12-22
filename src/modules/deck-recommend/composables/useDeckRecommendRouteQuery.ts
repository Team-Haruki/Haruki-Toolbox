import { nextTick, watch, type Ref } from "vue"
import { useRoute } from "vue-router"
import {
  parseDeckCustomBonusCharacterIdsInput,
  parseDeckCustomBonusSupportUnitsInput,
} from "../lib/recommend-options"
import {
  isAllowedRecommendTarget,
  normalizeDeckRecommendLiveType,
  normalizeLegacyRecommendModeTarget,
} from "../lib/recommend-form-utils"
import {
  DECK_RECOMMEND_CUSTOM_SIMULATED_UNIT,
  isDeckRecommendEventAttr,
  isDeckRecommendMode,
  isDeckRecommendSimulatedEventUnit,
  isDeckRecommendTarget,
  isSekaiRegionValue,
} from "../lib/form-fields"
import type { DeckFormState } from "./useDeckFormState"

/**
 * Fills the deck form from the page's address. The watcher runs at once, so
 * call this between reading the saved form and `useDeckFormRules`.
 */
export function useDeckRecommendRouteQuery(input: {
  form: DeckFormState
  routeHydrationInProgress: Ref<boolean>
  lockRegion: () => void
}) {
  const { form } = input
  const route = useRoute()
  let routeQueryHydrationSignature = ""

  function applyRegionQuery() {
    const queryRegion = readRouteQueryString("dataRegion") ?? readRouteQueryString("region")
    if (queryRegion && isSekaiRegionValue(queryRegion)) {
      input.lockRegion()
      form.dataRegion.value = queryRegion
    }
  }

  function applyModeAndTargetQuery() {
    const queryMode = readRouteQueryString("mode")
    const legacyModeTarget = normalizeLegacyRecommendModeTarget(queryMode)
    if (legacyModeTarget) {
      form.recommendMode.value = legacyModeTarget.mode
      form.recommendTarget.value = legacyModeTarget.target
    } else if (queryMode && isDeckRecommendMode(queryMode)) {
      form.recommendMode.value = queryMode
    }
    const queryTarget = readRouteQueryString("target") ?? readRouteQueryString("recommendTarget")
    if (queryTarget && isDeckRecommendTarget(queryTarget) && isAllowedRecommendTarget(queryTarget, form.recommendMode.value)) {
      form.recommendTarget.value = queryTarget
    }
  }

  function applyLiveAndMusicQuery() {
    const normalizedLiveType = normalizeDeckRecommendLiveType(readRouteQueryString("liveType"))
    form.liveType.value = form.isLiveTypeLocked.value ? "solo" : normalizedLiveType ?? form.liveType.value
    const queryMusicId = readPositiveIntegerRouteQuery("musicId")
    if (queryMusicId) {
      form.selectedMusicId.value = String(queryMusicId)
    }
    const difficulty = normalizeRouteMusicDifficulty(readRouteQueryString("musicDifficulty"))
      ?? normalizeRouteMusicDifficulty(readRouteQueryString("difficulty"))
    if (difficulty) {
      form.selectedDifficulty.value = difficulty
    }
  }

  function applyBonusTargetQuery() {
    const queryBonusTargets = readRouteQueryString("bonusTargets")
      ?? readRouteQueryString("targetBonuses")
      ?? readRouteQueryString("target_bonus_list")
    if (queryBonusTargets) {
      form.bonusTargetsInput.value = queryBonusTargets
    }
  }

  function applyCustomBonusQuery(): boolean {
    const queryAttr = readRouteQueryString("customBonusAttr")
    if (queryAttr && isDeckRecommendEventAttr(queryAttr)) {
      form.simulatedEventAttr.value = queryAttr
    }
    const queryCharacters = readRouteQueryString("customBonusCharacters")
      ?? readRouteQueryString("customBonusCharacterIds")
    if (queryCharacters) {
      form.customBonusCharacterIds.value = parseDeckCustomBonusCharacterIdsInput(queryCharacters).values
    }
    const querySupportUnits = readRouteQueryString("customBonusSupportUnits")
    if (querySupportUnits) {
      form.customBonusSupportUnits.value = parseDeckCustomBonusSupportUnitsInput(querySupportUnits).values
    }
    const queryFilterOtherUnit = readRouteQueryBoolean("filterOtherUnit")
    if (queryFilterOtherUnit != null) {
      form.filterOtherUnit.value = queryFilterOtherUnit
    }
    return Boolean(queryCharacters || querySupportUnits)
  }

  function applySimulationAndBoostQuery(hasCustomBonusQuery: boolean) {
    const queryUnit = readRouteQueryString("simulatedEventUnit")
    if (queryUnit && isDeckRecommendSimulatedEventUnit(queryUnit)) {
      form.simulatedEventUnit.value = queryUnit
      form.eventSimulationEnabled.value = true
    } else if (hasCustomBonusQuery) {
      form.simulatedEventUnit.value = DECK_RECOMMEND_CUSTOM_SIMULATED_UNIT
      form.eventSimulationEnabled.value = true
    }
    const queryBoost = readIntegerRouteQuery("boost")
    if (queryBoost != null && queryBoost >= 0 && queryBoost <= 10) {
      form.boostInput.value = String(queryBoost)
    }
  }

  function applyDeckRecommendRouteQuery() {
    const signature = createDeckRecommendRouteQuerySignature()
    if (!signature || signature === routeQueryHydrationSignature) {
      return
    }

    routeQueryHydrationSignature = signature
    input.routeHydrationInProgress.value = true
    applyRegionQuery()
    applyModeAndTargetQuery()
    applyLiveAndMusicQuery()
    applyBonusTargetQuery()
    applySimulationAndBoostQuery(applyCustomBonusQuery())

    void nextTick(() => {
      input.routeHydrationInProgress.value = false
    })
  }

  function createDeckRecommendRouteQuerySignature() {
    const keys = [
      "source",
      "mode",
      "target",
      "recommendTarget",
      "dataRegion",
      "region",
      "liveType",
      "musicId",
      "musicDifficulty",
      "difficulty",
      "bonusTargets",
      "targetBonuses",
      "target_bonus_list",
      "customBonusAttr",
      "customBonusCharacters",
      "customBonusCharacterIds",
      "customBonusSupportUnits",
      "filterOtherUnit",
      "simulatedEventUnit",
      "boost",
    ]
    const values = keys.map((key) => `${key}=${readRouteQueryString(key) ?? ""}`)
    return values.some((value) => !value.endsWith("=")) ? values.join("&") : ""
  }

  function readRouteQueryString(key: string): string | null {
    const value = route.query[key]
    const raw = Array.isArray(value) ? value[0] : value
    if (typeof raw !== "string") {
      return null
    }

    const trimmed = raw.trim()
    return trimmed ? trimmed : null
  }

  function readPositiveIntegerRouteQuery(key: string): number | null {
    const value = readIntegerRouteQuery(key)
    return value != null && value > 0 ? value : null
  }

  function readIntegerRouteQuery(key: string): number | null {
    const value = readRouteQueryString(key)
    if (!value) {
      return null
    }

    const parsed = Number(value)
    return Number.isInteger(parsed) ? parsed : null
  }

  function readRouteQueryBoolean(key: string): boolean | null {
    const value = readRouteQueryString(key)
    if (!value) {
      return null
    }

    const normalized = value.toLowerCase()
    if (["1", "true", "yes", "on"].includes(normalized)) {
      return true
    }
    if (["0", "false", "no", "off"].includes(normalized)) {
      return false
    }
    return null
  }

  function normalizeRouteMusicDifficulty(value: string | null): string | null {
    if (!value) {
      return null
    }

    const normalized = value.trim().toLowerCase()
    return /^[a-z_]+$/.test(normalized) ? normalized : null
  }

  watch(
    () => route.query,
    () => {
      applyDeckRecommendRouteQuery()
    },
    { immediate: true },
  )
}
