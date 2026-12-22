import { computed, type Ref } from "vue"
import { useSettingsStore } from "@/shared/stores/settings"
import type { CatalogCharacter, CatalogMasterCard, SekaiUnit } from "@/shared/sekai/catalog"
import { useCharactersIndex } from "@/shared/sekai/catalog-resources"
import { useCardsIndex } from "@/shared/sekai/indexes/use-cards-index"
import type { SekaiRegion } from "@/types"

/**
 * Masterdata of the card box page. Unlike the catalog pages, the region is
 * the selected game account's server (not the catalog region setting) and is
 * null while no account is selected.
 */
export function useCardBoxCatalog(region: Ref<SekaiRegion | null>) {
  const settingsStore = useSettingsStore()
  const cardsIndex = useCardsIndex(region)
  const charactersIndex = useCharactersIndex(region)

  return {
    loading: computed(() => cardsIndex.loading.value || charactersIndex.loading.value),
    error: computed(() => cardsIndex.error.value ?? charactersIndex.error.value),
    assetEndpoint: computed(() => settingsStore.currentAssetEndpoint),
    cards: computed<readonly CatalogMasterCard[]>(() => cardsIndex.data.value?.list ?? []),
    characterMap: computed<ReadonlyMap<number, CatalogCharacter>>(() => charactersIndex.data.value?.characterMap ?? new Map()),
    unitColorMap: computed<ReadonlyMap<SekaiUnit, string>>(() => charactersIndex.data.value?.unitColorMap ?? new Map()),
    refresh: async () => {
      await Promise.all([cardsIndex.revalidate(), charactersIndex.revalidate()])
    },
  }
}
