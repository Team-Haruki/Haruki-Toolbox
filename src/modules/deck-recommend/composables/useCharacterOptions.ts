import { computed, type Ref } from "vue"
import type { SekaiRegion } from "@/types"
import { combineSectionState } from "@/shared/sekai/catalog-section-state"
import { useCharactersIndex } from "@/shared/sekai/catalog-resources"
import type { CharacterOption } from "../lib/master-options"

export function useCharacterOptions(region: Ref<SekaiRegion>) {
  const index = useCharactersIndex(region)

  return {
    options: computed<CharacterOption[]>(() => (index.data.value?.characters ?? []).map((character) => ({
      id: character.id,
      value: String(character.id),
      label: character.name,
      unit: character.unit,
      iconUrl: character.iconUrl,
    }))),
    /** Loading, a failed download and its retry. */
    state: combineSectionState([index]),
  }
}
