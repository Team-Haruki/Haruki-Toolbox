import { describe, expect, test } from "bun:test"
import { effectScope } from "vue"
import { useAudioExclusive } from "@/composables/useAudioExclusive"
import { useStorySound } from "./useStorySound"

/** A story runtime that reports its sound the way StoryRuntime does. */
function setup() {
  const scope = effectScope()
  const music = { paused: 0 }
  return scope.run(() => {
    let playing = false
    const story = {
      muted: false,
      setMuted(on: boolean) {
        if (story.muted === on) return
        story.muted = on
        if (playing) sound.onSound(!on)
      },
      play(on: boolean) {
        playing = on
        if (!story.muted) sound.onSound(on)
      },
    }
    const sound = useStorySound(() => story)
    const slot = useAudioExclusive(() => music.paused++)
    return { scope, story, sound, music, slot }
  })!
}

describe("useStorySound", () => {
  test("a story that starts pauses the music, and music that starts mutes the story", () => {
    const { scope, story, music, slot } = setup()
    slot.claim()
    story.play(true)
    expect(music.paused).toBe(1)
    expect(slot.isActive()).toBe(false)

    slot.claim()
    expect(story.muted).toBe(true)
    expect(slot.isActive()).toBe(true)
    expect(music.paused).toBe(1)
    scope.stop()
  })

  test("a muted story leaves the music alone until it is unmuted", () => {
    const { scope, story, music, slot } = setup()
    story.muted = true
    slot.claim()
    story.play(true)
    expect(music.paused).toBe(0)
    story.setMuted(false)
    expect(music.paused).toBe(1)
    scope.stop()
  })

  test("the next episode is heard again after music muted this one, not after the reader did", () => {
    const { scope, story, sound, music, slot } = setup()
    story.play(true)
    slot.claim()
    story.play(false)
    sound.onPick()
    expect(story.muted).toBe(false)
    story.play(true)
    expect(music.paused).toBe(1)

    story.setMuted(true)
    story.play(false)
    sound.onPick()
    expect(story.muted).toBe(true)
    scope.stop()
  })

  test("a story that stops gives the slot back", () => {
    const { scope, story, slot } = setup()
    story.play(true)
    story.play(false)
    slot.claim()
    expect(story.muted).toBe(false)
    scope.stop()
  })
})
