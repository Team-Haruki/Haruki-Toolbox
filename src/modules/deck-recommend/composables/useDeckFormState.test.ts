import { afterEach, describe, expect, it } from "bun:test"
import { effectScope, nextTick, type EffectScope } from "vue"
import { createDefaultDeckForm, parseStoredDeckForm, storeDeckForm, type DeckFormValues } from "../lib/form-fields"
import { resolveInitialDeckForm } from "../lib/saved-config"
import { useDeckFormRules } from "./useDeckFormRules"
import { useDeckFormState } from "./useDeckFormState"

let scope: EffectScope | null = null
afterEach(() => scope?.stop())

function open(saved: Partial<DeckFormValues> = {}, keepSkillStrategies = false) {
  scope = effectScope()
  return scope.run(() => {
    const form = useDeckFormState({ ...createDefaultDeckForm(), ...saved })
    useDeckFormRules(form, { keepSkillStrategies })
    return form
  })!
}

describe("the deck form", () => {
  it("goes back to every default when it is cleared, from any mode", async () => {
    for (const mode of ["event", "challenge", "bonus", "mysekai", "max"] as const) {
      const form = open({ liveType: "auto" })
      form.recommendMode.value = mode
      await nextTick()
      form.fill({
        recommendTarget: "power", selectedAlgorithms: ["ga"], algorithmSelectionMode: "manual", useCurrentDeck: true,
        boostInput: 7, fixedCardIds: [1], areaItemLevelOverrideInputs: { 1: "2" }, skillReferenceStrategy: "min",
      })
      await nextTick()
      form.reset({ selectedAccountKey: "jp:1" })
      await nextTick()
      expect([mode, form.values.value]).toEqual([mode, { ...createDefaultDeckForm(), selectedAccountKey: "jp:1" }])
    }
  })

  it("marks the result as another form's after a change inside a list, and not after a mere re-read", async () => {
    const form = open()
    const before = form.signature.value
    form.trainingConfig.value[3].maxSkillLevel = true
    expect(form.signature.value).not.toBe(before)
    form.fill(createDefaultDeckForm())
    expect(form.signature.value).toBe(before)
  })

  it("stores what it holds", () => {
    const form = open({ fixedCardIds: [3], specificSkillOrderInput: "12345" })
    const stored = JSON.parse(JSON.stringify(storeDeckForm(form.values.value)))
    expect({ ...createDefaultDeckForm(), ...parseStoredDeckForm(stored) }).toEqual(form.values.value)
  })
})

describe("what one field does to the others", () => {
  it("runs bonus and challenge decks solo and gives the live type back afterwards", async () => {
    const form = open({ liveType: "auto" })
    form.recommendMode.value = "challenge"
    await nextTick()
    expect([form.activeLiveType.value, form.isLiveTypeLocked.value]).toEqual(["solo", true])
    form.recommendMode.value = "bonus"
    await nextTick()
    expect(form.activeLiveType.value).toBe("solo")
    form.recommendMode.value = "event"
    await nextTick()
    expect(form.activeLiveType.value).toBe("auto")
  })

  it("starts from multi live after a form that was saved locked", async () => {
    const form = open(resolveInitialDeckForm({ recommendMode: "challenge", liveType: "solo" }, {}))
    expect(form.activeLiveType.value).toBe("solo")
    form.recommendMode.value = "event"
    await nextTick()
    expect(form.activeLiveType.value).toBe("multi")
  })

  it("keeps a live type chosen together with the mode, solo included", async () => {
    for (const liveType of ["auto", "solo", "multi"] as const) {
      const form = open()
      form.recommendMode.value = "challenge"
      await nextTick()
      form.fill({ recommendMode: "event", liveType })
      await nextTick()
      expect(form.activeLiveType.value).toBe(liveType)
    }
  })

  it("keeps saved skill strategies until the mode, target or live type changes", async () => {
    const saved = { skillOrderStrategy: "specific", skillReferenceStrategy: "min" } as const
    const form = open(saved, true)
    await nextTick()
    expect(form.values.value).toMatchObject(saved)
    form.recommendTarget.value = "skill"
    await nextTick()
    expect([form.skillOrderStrategy.value, form.skillReferenceStrategy.value]).toEqual(["max", "max"])
    form.recommendTarget.value = "score"
    await nextTick()
    expect(form.skillReferenceStrategy.value).toBe("average")
    form.recommendMode.value = "challenge"
    await nextTick()
    expect(form.skillReferenceStrategy.value).toBe("max")
  })

  it("leaves out what a mode has no use for", async () => {
    const form = open({ eventSimulationEnabled: true, useCurrentDeck: true, fixedCharacterIds: [1], recommendTarget: "skill" })
    form.recommendMode.value = "challenge"
    await nextTick()
    expect([form.eventSimulationEnabled.value, form.useCurrentDeck.value, form.fixedCharacterIds.value.length, form.recommendTarget.value])
      .toEqual([false, false, 0, "score"])
    form.recommendMode.value = "bonus"
    await nextTick()
    expect([form.recommendTarget.value, form.activeAlgorithms.value]).toEqual(["bonus", ["dfs"]])
    expect(form.selectedAlgorithms.value).toEqual(["xbb"])
  })

  it("goes back to the default search with the automatic selection", async () => {
    const form = open({ algorithmSelectionMode: "manual", selectedAlgorithms: ["ga", "rl"] })
    expect(form.selectedAlgorithms.value).toEqual(["ga", "rl"])
    form.algorithmSelectionMode.value = "auto"
    await nextTick()
    expect(form.selectedAlgorithms.value).toEqual(["xbb"])
  })
})
