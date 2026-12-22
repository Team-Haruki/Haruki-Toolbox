import { computed, shallowRef, watch, type Ref, type ShallowRef } from "vue"
import { describeErrorCause } from "@/lib/error-utils"
import { useSekaiCatalogStore } from "@/shared/sekai/catalog-store"
import { useSekaiDataStore } from "@/shared/stores/sekai-data"
import type { SekaiRegion } from "@/types"
import {
  buildEventOptions,
  buildWorldBloomCharacterOptions,
  readMasterRecords,
  type RankBorderEventOption,
  type RankBorderMasterBondsHonor,
  type RankBorderMasterBondsHonorWord,
  type RankBorderMasterCard,
  type RankBorderMasterGameCharacterUnit,
  type RankBorderMasterHonor,
  type RankBorderMasterHonorGroup,
  type RankBorderMasterHonorBackground,
  type RankBorderMasterHonorWord,
  type RankBorderWorldBloomCharacterOption,
  type SekaiEvent,
  type SekaiGameCharacter,
  type SekaiWorldBloom,
} from "../lib/master-data-types"

const REQUIRED_FILES = ["events", "worldBlooms", "gameCharacters"] as const
const PROFILE_CUSTOMIZATION_FILES = ["honorBackgrounds", "honorWords"] as const
const PROFILE_ASSET_FILES = ["cards", "honors", "honorGroups", "bondsHonors", "bondsHonorWords", "gameCharacterUnits", ...PROFILE_CUSTOMIZATION_FILES] as const

/**
 * MODULE-LEVEL master-data cache for the rank-border feature.
 *
 * The refs below outlive any component instance, so revisiting /rank-border
 * reuses the already-parsed master tables instead of replaying the
 * IndexedDB + worker + JSON.parse waterfall on every route entry. Arrays are
 * shallowRefs on purpose: the tables hold thousands of records and never
 * mutate in place, so deep reactivity would only add proxy overhead.
 */
type RegionMasterEntry = {
  events: ShallowRef<SekaiEvent[]>
  worldBlooms: ShallowRef<SekaiWorldBloom[]>
  gameCharacters: ShallowRef<SekaiGameCharacter[]>
  cards: ShallowRef<RankBorderMasterCard[]>
  honors: ShallowRef<RankBorderMasterHonor[]>
  honorGroups: ShallowRef<RankBorderMasterHonorGroup[]>
  honorBackgrounds: ShallowRef<RankBorderMasterHonorBackground[]>
  honorWords: ShallowRef<RankBorderMasterHonorWord[]>
  bondsHonors: ShallowRef<RankBorderMasterBondsHonor[]>
  bondsHonorWords: ShallowRef<RankBorderMasterBondsHonorWord[]>
  gameCharacterUnits: ShallowRef<RankBorderMasterGameCharacterUnit[]>
  loading: Ref<boolean>
  error: Ref<string | null>
  coreLoadedVersion: string | null
  assetsLoadedVersion: string | null
  corePromise: Promise<void> | null
  assetsPromise: Promise<void> | null
}

const regionEntries = new Map<SekaiRegion, RegionMasterEntry>()

function getRegionEntry(region: SekaiRegion): RegionMasterEntry {
  let entry = regionEntries.get(region)
  if (!entry) {
    entry = {
      events: shallowRef([]),
      worldBlooms: shallowRef([]),
      gameCharacters: shallowRef([]),
      cards: shallowRef([]),
      honors: shallowRef([]),
      honorGroups: shallowRef([]),
      honorBackgrounds: shallowRef([]),
      honorWords: shallowRef([]),
      bondsHonors: shallowRef([]),
      bondsHonorWords: shallowRef([]),
      gameCharacterUnits: shallowRef([]),
      loading: shallowRef(false),
      error: shallowRef(null),
      coreLoadedVersion: null,
      assetsLoadedVersion: null,
      corePromise: null,
      assetsPromise: null,
    }
    regionEntries.set(region, entry)
  }
  return entry
}

export function useRankBorderMasterData(region: Ref<SekaiRegion>, selectedEventId: Ref<string | null>) {
  const sekaiDataStore = useSekaiDataStore()
  const catalogStore = useSekaiCatalogStore()

  const entry = computed(() => getRegionEntry(region.value))
  const regionState = computed(() => sekaiDataStore.regionStates[region.value])

  const events = computed(() => entry.value.events.value)
  const worldBlooms = computed(() => entry.value.worldBlooms.value)
  const gameCharacters = computed(() => entry.value.gameCharacters.value)
  const cards = computed(() => entry.value.cards.value)
  const honors = computed(() => entry.value.honors.value)
  const honorGroups = computed(() => entry.value.honorGroups.value)
  const honorBackgrounds = computed(() => entry.value.honorBackgrounds.value)
  const honorWords = computed(() => entry.value.honorWords.value)
  const bondsHonors = computed(() => entry.value.bondsHonors.value)
  const bondsHonorWords = computed(() => entry.value.bondsHonorWords.value)
  const gameCharacterUnits = computed(() => entry.value.gameCharacterUnits.value)
  const loading = computed(() => entry.value.loading.value)
  const error = computed(() => entry.value.error.value)

  const eventOptions = computed<RankBorderEventOption[]>(() =>
    buildEventOptions(events.value, worldBlooms.value),
  )
  const selectedEvent = computed(() =>
    eventOptions.value.find((option) => option.value === selectedEventId.value) ?? null,
  )
  const worldBloomCharacterOptions = computed<RankBorderWorldBloomCharacterOption[]>(() =>
    buildWorldBloomCharacterOptions(selectedEventId.value, worldBlooms.value, gameCharacters.value),
  )

  watch(
    [() => region.value, () => regionState.value.masterFetchVersion],
    () => {
      void loadCore()
    },
    { immediate: true },
  )

  async function loadCore(force = false) {
    const target = getRegionEntry(region.value)
    const version = regionState.value.masterFetchVersion
    if (!force && target.coreLoadedVersion === version && target.events.value.length > 0) {
      return
    }
    if (!force && target.corePromise) {
      return target.corePromise
    }

    const targetRegion = region.value
    const load = async () => {
      target.loading.value = true
      target.error.value = null
      try {
        const files = await catalogStore.readFiles(targetRegion, REQUIRED_FILES, { force, keepRaw: false })
        target.events.value = readMasterRecords(files.events)
        target.worldBlooms.value = readMasterRecords(files.worldBlooms)
        target.gameCharacters.value = readMasterRecords(files.gameCharacters)
        target.coreLoadedVersion = version
      } catch (loadError) {
        target.events.value = []
        target.worldBlooms.value = []
        target.gameCharacters.value = []
        target.coreLoadedVersion = null
        target.error.value = describeErrorCause(loadError)
      } finally {
        target.loading.value = false
        if (target.corePromise === promise) {
          target.corePromise = null
        }
      }
    }
    const promise = load()
    target.corePromise = promise
    return promise
  }

  async function loadProfileAssets(force = false) {
    const target = getRegionEntry(region.value)
    const version = regionState.value.masterFetchVersion
    if (!force && target.assetsLoadedVersion === version && target.cards.value.length > 0) {
      return
    }
    if (!force && target.assetsPromise) {
      return target.assetsPromise
    }

    const targetRegion = region.value
    const load = async () => {
      try {
        const files = await catalogStore.readFiles(targetRegion, PROFILE_ASSET_FILES, {
          force,
          keepRaw: false,
          optional: PROFILE_CUSTOMIZATION_FILES,
        })
        target.cards.value = readMasterRecords(files.cards)
        target.honors.value = readMasterRecords(files.honors)
        target.honorGroups.value = readMasterRecords(files.honorGroups)
        target.honorBackgrounds.value = readMasterRecords(files.honorBackgrounds)
        target.honorWords.value = readMasterRecords(files.honorWords)
        target.bondsHonors.value = readMasterRecords(files.bondsHonors)
        target.bondsHonorWords.value = readMasterRecords(files.bondsHonorWords)
        target.gameCharacterUnits.value = readMasterRecords(files.gameCharacterUnits)
        target.assetsLoadedVersion = version
      } catch {
        target.assetsLoadedVersion = null
      } finally {
        if (target.assetsPromise === promise) {
          target.assetsPromise = null
        }
      }
    }
    const promise = load()
    target.assetsPromise = promise
    return promise
  }

  return {
    eventOptions,
    selectedEvent,
    worldBloomCharacterOptions,
    cards,
    honors,
    honorGroups,
    honorBackgrounds,
    honorWords,
    bondsHonors,
    bondsHonorWords,
    gameCharacterUnits,
    loading,
    error,
    reload: () => loadCore(true),
    loadProfileAssets,
  }
}

export type RankBorderMasterData = ReturnType<typeof useRankBorderMasterData>
