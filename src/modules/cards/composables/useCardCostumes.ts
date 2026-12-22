import { computed, ref, shallowRef, watch, type Ref } from "vue"
import { describeErrorCause } from "@/lib/error-utils"
import type { SekaiRegion } from "@/types"
import { combineSectionState } from "@/shared/sekai/catalog-section-state"
import { useSekaiCatalogStore } from "@/shared/sekai/catalog-store"
import { regionUsesCdnVersion } from "@/shared/sekai/data-sources"
import { useSekaiDataStore } from "@/shared/stores/sekai-data"
import {
  fillCostumeNames,
  hasBlankCostumeNames,
  resolveCardCostumeGroups,
  type CardCostumeGroup,
} from "@/modules/cards/lib/card-detail"

/**
 * Costume master files are heavyweight (costume3ds is tens of MB), so they
 * are read on demand through the catalog store's raw-file LRU (never kept as
 * a built resource) and reduced to the one card's groups.
 */
const CARD_COSTUME_MASTER_FILES = ["cardCostume3ds", "costume3ds"] as const
/** Where cn/tw/kr keep the names their costume3ds leaves blank (0.16 MB); jp and en have no such files. */
const COSTUME_NAME_MASTER_FILES = ["costume3dGroups", "costume3dColors"] as const

export function useCardCostumes(region: Ref<SekaiRegion>, cardId: Ref<number | null>) {
  const catalogStore = useSekaiCatalogStore()
  const sekaiDataStore = useSekaiDataStore()
  /** Null until the files are read, and when they could not be. */
  const groups = shallowRef<CardCostumeGroup[] | null>(null)
  const loading = ref(false)
  const error = ref<string | null>(null)

  let loadToken = 0

  watch(
    [region, cardId, () => sekaiDataStore.regionStates[region.value]?.masterFetchVersion ?? null],
    () => {
      void load()
    },
    { immediate: true },
  )

  async function load() {
    const targetCardId = cardId.value
    const targetRegion = region.value
    const token = ++loadToken
    groups.value = null
    if (targetCardId == null) {
      loading.value = false
      return
    }

    loading.value = true
    error.value = null
    try {
      const files = await catalogStore.readFiles(targetRegion, CARD_COSTUME_MASTER_FILES)
      if (token !== loadToken) {
        return
      }

      const found = resolveCardCostumeGroups(files.cardCostume3ds, files.costume3ds, targetCardId)
      groups.value = found
      if (regionUsesCdnVersion(targetRegion) && hasBlankCostumeNames(found)) {
        void fillNames(targetRegion, found, token)
      }
    } catch (loadError) {
      if (token === loadToken) {
        error.value = describeErrorCause(loadError)
      }
    } finally {
      if (token === loadToken) {
        loading.value = false
      }
    }
  }

  /** Names are extra: without them the section labels a group by its slot. */
  async function fillNames(targetRegion: SekaiRegion, found: readonly CardCostumeGroup[], token: number) {
    try {
      const names = await catalogStore.readFiles(targetRegion, COSTUME_NAME_MASTER_FILES)
      if (token === loadToken) {
        groups.value = fillCostumeNames(found, names.costume3dGroups, names.costume3dColors)
      }
    } catch (nameError) {
      console.warn("Costume names:", nameError)
    }
  }

  return {
    groups: computed(() => groups.value ?? []),
    state: combineSectionState([{ data: groups, loading, refreshing: loading, error, reload: load }]),
  }
}
