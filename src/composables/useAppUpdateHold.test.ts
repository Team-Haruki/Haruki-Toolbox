import { afterEach, describe, expect, test } from "bun:test"
import { effectScope, ref } from "vue"
import { isAppUpdateHeld } from "@/lib/app-update-hold"
import { useAppUpdateHold } from "./useAppUpdateHold"

describe("useAppUpdateHold", () => {
  const scope = effectScope()
  afterEach(() => scope.stop())

  test("holds while active and lets go when the component is gone", () => {
    const secretShown = ref(false)
    const musicPlaying = ref(true)
    const other = effectScope()
    scope.run(() => useAppUpdateHold(() => secretShown.value))
    other.run(() => useAppUpdateHold(() => musicPlaying.value))
    expect(isAppUpdateHeld()).toBe(true)

    secretShown.value = true
    musicPlaying.value = false
    expect(isAppUpdateHeld()).toBe(true)

    secretShown.value = false
    expect(isAppUpdateHeld()).toBe(false)

    musicPlaying.value = true
    other.stop()
    expect(isAppUpdateHeld()).toBe(false)
  })
})
