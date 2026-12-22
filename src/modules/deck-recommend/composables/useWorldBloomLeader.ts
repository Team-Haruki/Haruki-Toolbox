import { computed, watch, type Ref } from "vue"
import type { useWorldBloomCharacterOptions } from "./useWorldBloomCharacterOptions"

/**
 * Who a World Bloom run is for. A chapter belongs to one character; the
 * finale has none, and there the player may name the team's leader instead.
 * Before the chapters are read it is neither, and the run has to wait
 * (`chaptersKnown`).
 */
export function useWorldBloomLeader(input: {
  /** The chapters of the selected event. */
  chapters: ReturnType<typeof useWorldBloomCharacterOptions>
  eventType: Ref<string | null>
  /** What the player picked; follows the chapters when the event changes. */
  characterId: Ref<string | null>
  /** Off while the page is not about an official event. */
  enabled?: () => boolean
}) {
  const { chapters } = input
  const isWorldBloom = computed(() =>
    input.eventType.value === "world_bloom" && (input.enabled?.() ?? true))
  const isFinale = computed(() =>
    isWorldBloom.value && chapters.known.value && chapters.characterIds.value.length === 0)

  // A saved form names its character before the chapters are read. It may be
  // the leader of a finale; one picked for another event may not.
  let isSavedPick = true
  watch(
    [
      isWorldBloom,
      isFinale,
      chapters.defaultCharacterId,
      () => chapters.characterIds.value.join(","),
    ],
    () => {
      if (!isWorldBloom.value || !chapters.known.value) {
        return
      }
      const allowedIds = chapters.characterIds.value
      if (isFinale.value) {
        input.characterId.value = isSavedPick ? input.characterId.value : null
      } else if (input.characterId.value == null || !allowedIds.includes(Number(input.characterId.value))) {
        input.characterId.value = String(chapters.defaultCharacterId.value ?? allowedIds[0])
      }
      isSavedPick = false
    },
    { immediate: true },
  )

  return {
    isWorldBloom,
    isFinale,
    allowedCharacterIds: computed<readonly number[] | null>(() =>
      chapters.characterIds.value.length > 0 ? chapters.characterIds.value : null),
    chapterCharacterId: computed(() => isWorldBloom.value && !isFinale.value ? input.characterId.value : null),
    forcedLeaderCharacterId: computed(() => isFinale.value ? input.characterId.value : null),
    chaptersKnown: chapters.known,
    chaptersState: chapters.state,
  }
}
