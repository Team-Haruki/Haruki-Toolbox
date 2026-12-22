import { useAudioExclusive } from "@/composables/useAudioExclusive"

/** What the story needs from its runtime here. */
type StorySoundSource = { muted: boolean; setMuted: (on: boolean) => void }

/**
 * The story's part in the page's one audio slot: it takes the slot while it
 * sounds, and is muted when something else starts (its lines go on: the
 * player has no pause). Unmuting it, or picking another episode after such a
 * mute, takes the slot back; a mute the reader chose stays.
 */
export function useStorySound(source: () => StorySoundSource | null) {
  let mutedByOthers = false
  const slot = useAudioExclusive(() => {
    source()?.setMuted(true)
    mutedByOthers = true
  })

  return {
    /** The story started or stopped being heard. */
    onSound(sounding: boolean) {
      mutedByOthers = false
      if (sounding) slot.claim()
      else slot.release()
    },
    onPick() {
      if (mutedByOthers) source()?.setMuted(false)
      mutedByOthers = false
    },
  }
}
