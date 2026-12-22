import { computed, type Ref } from "vue"
import type { SekaiRegion } from "@/types"
import { useCharactersIndex } from "@/shared/sekai/catalog-resources"
import type { CharacterOption } from "../lib/master-options"

export function useCharacterOptions(region: Ref<SekaiRegion>) {
  const { data, loading } = useCharactersIndex(region)

  return {
    options: computed<CharacterOption[]>(() => (data.value?.characters ?? []).map((character) => ({
      id: character.id,
      value: String(character.id),
      label: character.name,
      unit: character.unit,
      iconUrl: character.iconUrl,
    }))),
    loading,
  }
}
