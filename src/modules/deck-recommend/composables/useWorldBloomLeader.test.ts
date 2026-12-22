import { afterEach, describe, expect, it } from "bun:test"
import { computed, effectScope, nextTick, ref, type EffectScope } from "vue"
import { useWorldBloomLeader } from "./useWorldBloomLeader"

let scope: EffectScope | null = null
afterEach(() => scope?.stop())

type Chapters = { ids: number[]; current?: number } | null

function setup(eventType: string | null, chapters: Chapters, picked: string | null = null) {
  scope = effectScope()
  return scope.run(() => {
    const type = ref(eventType)
    const loaded = ref<Chapters>(chapters)
    const characterId = ref(picked)
    const enabled = ref(true)
    const leader = useWorldBloomLeader({
      chapters: {
        characterIds: computed(() => loaded.value?.ids ?? []),
        defaultCharacterId: computed(() => loaded.value?.current ?? loaded.value?.ids[0] ?? null),
        known: computed(() => type.value !== "world_bloom" || loaded.value != null),
        state: { loading: computed(() => false), error: computed(() => null), retrying: computed(() => false), reload: async () => {} },
      },
      eventType: type,
      characterId,
      enabled: () => enabled.value,
    })
    return { type, loaded, characterId, enabled, leader }
  })!
}

describe("who a World Bloom run is for", () => {
  it("is the running chapter's character until another one is picked", async () => {
    const { characterId, leader } = setup("world_bloom", { ids: [5, 6, 7], current: 6 })
    expect([leader.chapterCharacterId.value, leader.forcedLeaderCharacterId.value]).toEqual(["6", null])
    characterId.value = "7"
    await nextTick()
    expect([leader.chapterCharacterId.value, leader.isFinale.value]).toEqual(["7", false])
  })

  it("is nobody in the finale, where a picked character leads the team", async () => {
    const { loaded, characterId, leader } = setup("world_bloom", { ids: [3, 4] }, "3")
    loaded.value = { ids: [] }
    await nextTick()
    expect([leader.isFinale.value, characterId.value, leader.forcedLeaderCharacterId.value]).toEqual([true, null, null])
    characterId.value = "21"
    await nextTick()
    expect([leader.chapterCharacterId.value, leader.forcedLeaderCharacterId.value]).toEqual([null, "21"])
  })

  it("is not known before the chapters are read, which is no finale", async () => {
    const { loaded, characterId, leader } = setup("world_bloom", null, "5")
    expect([leader.chaptersKnown.value, leader.isFinale.value, leader.forcedLeaderCharacterId.value]).toEqual([false, false, null])
    expect(characterId.value).toBe("5")
    loaded.value = { ids: [5, 6], current: 6 }
    await nextTick()
    expect([leader.chaptersKnown.value, leader.chapterCharacterId.value]).toEqual([true, "5"])
  })

  it("keeps the leader a form was saved with", async () => {
    const { loaded, leader } = setup("world_bloom", null, "21")
    loaded.value = { ids: [] }
    await nextTick()
    expect([leader.isFinale.value, leader.forcedLeaderCharacterId.value]).toEqual([true, "21"])
  })

  it("replaces a character the next event has no chapter for", async () => {
    const { loaded, leader } = setup("world_bloom", { ids: [1, 2] }, "2")
    loaded.value = { ids: [9, 10] }
    await nextTick()
    expect(leader.chapterCharacterId.value).toBe("9")
  })

  it("stays out of other events and of modes without one", async () => {
    const { type, enabled, characterId, leader } = setup("marathon", { ids: [] }, "4")
    expect([leader.isWorldBloom.value, leader.isFinale.value, characterId.value]).toEqual([false, false, "4"])
    enabled.value = false
    type.value = "world_bloom"
    await nextTick()
    // A challenge deck keeps its own character while a finale is still selected.
    expect([leader.isFinale.value, leader.forcedLeaderCharacterId.value, characterId.value]).toEqual([false, null, "4"])
  })
})
