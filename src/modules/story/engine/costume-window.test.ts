import { readFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { describe, expect, test } from "bun:test"
import type { ScenarioSceneData } from "pjsk-scenario-player"
import { characterId, episode } from "./costume-fixtures"
import { CostumeWindow, STAGE_MAPS, STAGE_METHODS, type CostumeStage } from "./costume-window"

type FakeModel = { costume: string; display: { parent: unknown }; opacity: number; destroyed: boolean; pose: string; destroy(): void }

/** The library's stage as far as models go: same calls, same maps, no pictures. */
class FakeStage {
  chars = new Map<number, { costume: string; cm: FakeModel }>()
  modelCache = new Map<string, FakeModel>()
  loading = new Map<string, Promise<FakeModel | null>>()
  modelFx = new Map<FakeModel, unknown>()
  charLayer = { removeChild: (display: { parent: unknown }) => (display.parent = null) }
  loads: string[] = []
  most = 0
  broken = new Set<string>()
  /** Costumes that take longer than the library waits for one, until their promise resolves. */
  slow = new Map<string, Promise<void>>()

  loadCostume(costume: string) {
    const hit = this.modelCache.get(costume)
    if (hit) return Promise.resolve(hit)
    let load = this.loading.get(costume)
    if (!load) {
      this.loads.push(costume)
      load = Promise.resolve(this.slow.get(costume)).then(() => {
        if (this.broken.has(costume)) {
          this.loading.delete(costume)
          return null
        }
        const model: FakeModel = {
          costume, display: { parent: null }, opacity: 0, destroyed: false, pose: "",
          destroy: () => (model.destroyed = true),
        }
        this.modelCache.set(costume, model)
        this.most = Math.max(this.most, this.modelCache.size)
        return model
      })
      this.loading.set(costume, load)
    }
    return load
  }
  async preloadAll(costumes: { Character2dId: number; CostumeType: string }[], first: ReadonlySet<string>) {
    await Promise.all(costumes.filter((c) => first.has(c.CostumeType)).map((c) => this.loadCostume(c.CostumeType)))
  }
  private async put(id: number, costume: string) {
    const load = this.loadCostume(costume)
    const cm = this.slow.has(costume) && !this.modelCache.has(costume) ? null : await load
    if (!cm) throw new Error(`model unavailable: ${costume}`)
    if (cm.destroyed) throw new Error(`a freed model was shown: ${costume}`)
    const last = this.chars.get(id)
    if (last) this.charLayer.removeChild(last.cm.display)
    cm.display.parent = this.charLayer
    this.chars.set(id, { costume, cm })
    return cm
  }
  async place(id: number, costume: string, _side: number, _x: number, motion: string, _facial: string, visible: boolean) {
    const cm = await this.put(id, costume)
    cm.opacity = visible ? 1 : 0
    cm.pose = motion
  }
  async appear(id: number, costume: string, _side: number, _x: number, motion: string) {
    const present = this.chars.get(id)
    if (!costume && !present) return
    const cm = present && (!costume || costume === present.costume) ? present.cm : await this.put(id, costume)
    cm.opacity = 1
    if (motion) cm.pose = motion
  }
  async appearSlide(id: number, costume: string) {
    await this.appear(id, costume, 0, 0, "")
  }
  attachModelEffect(id: number, kind: string) {
    const present = this.chars.get(id)
    if (present) this.modelFx.set(present.cm, kind)
  }

  hide(id: number) {
    this.chars.get(id)!.cm.opacity = 0
  }
  /** What the library's jump does before it places the characters. */
  clear() {
    for (const { cm } of this.chars.values()) cm.display.parent = null
    this.chars.clear()
    this.modelFx.clear()
  }
  on(who: string) {
    const present = this.chars.get(characterId(who))
    return present && present.cm.opacity > 0 ? { costume: present.costume, pose: present.cm.pose, freed: present.cm.destroyed } : null
  }
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 0))

function setup(scn: ScenarioSceneData, keep: number, startAt = 0) {
  const stage = new FakeStage()
  const clock = { now: 0 }
  const window = new CostumeWindow(stage as unknown as CostumeStage, scn, keep, startAt, () => clock.now)
  /** Plays snippets [from, to) the way the library does, `ms` apart. */
  const play = async (from: number, to: number, ms = 3000) => {
    for (let i = from; i < to; i++) {
      clock.now += ms
      window.advance(i)
      const snippet = scn.Snippets[i]!
      const layout = scn.LayoutData[snippet.ReferenceIndex]!
      if (snippet.Action === 2 && layout.Type === 2) await stage.appear(layout.Character2dId, layout.CostumeType, 0, 0, layout.MotionName)
      else if (snippet.Action === 2) stage.hide(layout.Character2dId)
      await settle()
    }
  }
  const start = async () => {
    await stage.preloadAll([], new Set())
    for (const layout of scn.FirstLayout) await stage.appear(layout.Character2dId, layout.CostumeType, 0, 0, layout.MotionName)
  }
  return { stage, clock, window, play, start }
}

const parade = episode(
  { first: ["miku"] },
  ["pose", "miku", "wave"],
  ["hide", "miku"],
  ["show", "rin"], ["hide", "rin"],
  ["show", "len"], ["hide", "len"],
  ["show", "luka"], ["hide", "luka"],
  ["show", "meiko"], ["hide", "meiko"],
  ["show", "miku", ""],
  ["talk"],
)

describe("CostumeWindow", () => {
  test("only the next costumes load before the first line", async () => {
    const { stage, start } = setup(parade, 3)
    await start()
    expect(stage.loads).toEqual(["miku-1", "rin-1", "len-1"])
  })

  test("the costumes in memory stay bounded and every entrance is shown", async () => {
    const { stage, start, play } = setup(parade, 3)
    await start()
    for (const [index, who] of [[2, "rin"], [4, "len"], [6, "luka"], [8, "meiko"]] as const) {
      await play(index === 2 ? 0 : index - 1, index + 1)
      expect(stage.on(who)).toMatchObject({ costume: `${who}-1`, freed: false })
    }
    expect(stage.most).toBeLessThanOrEqual(4)
    expect(stage.modelCache.has("rin-1")).toBe(false)
  })

  test("a character who was let go comes back in the pose they left with", async () => {
    const { stage, start, play } = setup(parade, 2)
    await start()
    stage.chars.get(characterId("miku"))!.cm.pose = "wave"
    const before = stage.chars.get(characterId("miku"))!.cm
    await play(0, 11)
    expect(before.destroyed).toBe(true)
    expect(stage.on("miku")).toEqual({ costume: "miku-1", pose: "wave", freed: false })
  })

  test("a costume whose exit is still running is not freed", async () => {
    const { stage, start, play } = setup(parade, 2)
    await start()
    const miku = stage.chars.get(characterId("miku"))!.cm
    await play(0, 4, 100)
    expect(miku.destroyed).toBe(false)
  })

  test("a jump waits for those on the stage only and frees the rest at once", async () => {
    const { stage, window, start } = setup(parade, 2)
    await start()
    const hidden: Promise<void>[] = []
    window.jump(9, () => {
      stage.clear()
      hidden.push(stage.place(characterId("miku"), "miku-1", 4, 0, "wave", "", false))
      hidden.push(stage.place(characterId("rin"), "rin-1", 4, 0, "", "", false))
      hidden.push(stage.place(characterId("meiko"), "meiko-1", 4, 0, "", "", true))
    })
    expect(stage.modelCache.has("rin-1")).toBe(false)
    await Promise.all(hidden)
    expect(stage.on("meiko")).toMatchObject({ costume: "meiko-1" })
    await settle()
    // miku enters next and waits, hidden, in the pose of the line jumped to
    expect(stage.chars.get(characterId("miku"))!.cm).toMatchObject({ pose: "wave", opacity: 0, destroyed: false })
  })

  /** Plays past rin's visit, then jumps back to the line in it; ends when the library would go on from there. */
  async function backToRin(prepare: (stage: FakeStage) => void) {
    const visits = episode(
      { first: ["miku"] },
      ["show", "rin"], ["talk"], ["hide", "rin"],
      ["show", "len"], ["hide", "len"],
      ["show", "luka"], ["hide", "luka"],
    )
    const game = setup(visits, 2)
    const { stage, window, start, play } = game
    await start()
    await play(0, 7)
    expect(stage.modelCache.has("rin-1")).toBe(false)
    prepare(stage)
    let jump = Promise.resolve()
    window.jump(1, () => {
      stage.clear()
      jump = stage.place(characterId("rin"), "rin-1", 4, 0, "", "", true)
    })
    await jump
    return game
  }

  test("a jump goes on without a character whose costume does not load, who is asked for at their next entrance", async () => {
    const { stage } = await backToRin((stage) => stage.broken.add("rin-1"))
    await settle()
    expect(stage.on("rin")).toBeNull()
    stage.broken.clear()
    await stage.appear(characterId("rin"), "rin-1", 4, 0, "")
    expect(stage.on("rin")).toMatchObject({ costume: "rin-1", freed: false })
  })

  test("a costume that is late for a jump shows its character once it is there", async () => {
    let arrive = () => {}
    const { stage } = await backToRin((stage) => stage.slow.set("rin-1", new Promise((resolve) => (arrive = resolve))))
    expect(stage.on("rin")).toBeNull()
    arrive()
    await settle()
    expect(stage.on("rin")).toMatchObject({ costume: "rin-1", freed: false })
  })

  test("a costume that is late for a jump stays hidden when its character has left meanwhile", async () => {
    let arrive = () => {}
    const { stage, window } = await backToRin((stage) => stage.slow.set("rin-1", new Promise((resolve) => (arrive = resolve))))
    window.advance(2)
    arrive()
    await settle()
    expect(stage.chars.get(characterId("rin"))!.cm.opacity).toBe(0)
  })

  test("an episode starts without a character of its first line whose costume does not load", async () => {
    const { stage, start } = setup(parade, 2)
    stage.broken.add("miku-1")
    await start()
    expect(stage.on("miku")).toBeNull()
  })

  test("a character whose costume was late for their entrance joins the line they missed it in", async () => {
    const { stage, start, play } = setup(episode({ first: ["miku"] }, ["talk"], ["show", "rin"], ["talk"]), 1)
    let arrive = () => {}
    stage.slow.set("rin-1", new Promise((resolve) => (arrive = resolve)))
    await start()
    await play(1, 2)
    expect(stage.on("rin")).toBeNull()
    arrive()
    await settle()
    expect(stage.on("rin")).toMatchObject({ costume: "rin-1", freed: false })
  })

  test("an episode that continues from a later line loads that line's costumes", async () => {
    const { stage, start } = setup(parade, 2, 8)
    await start()
    expect(stage.loads).toEqual(["meiko-1", "miku-1"])
    expect(stage.chars.size).toBe(0)
  })

  test("a costume no host gives is not asked for over and over", async () => {
    const { stage, start, play } = setup(parade, 2)
    stage.broken.add("len-1")
    await start()
    await play(0, 3)
    await play(3, 4)
    await play(3, 4)
    expect(stage.loads.filter((costume) => costume === "len-1")).toHaveLength(1)
  })

  test("an effect on a character who was let go brings them back with it, and keeps them", async () => {
    const { stage, start, play } = setup(parade, 2)
    await start()
    await play(0, 6)
    expect(stage.chars.has(characterId("miku"))).toBe(false)
    stage.attachModelEffect(characterId("miku"), "hologram")
    await settle()
    const miku = stage.chars.get(characterId("miku"))!.cm
    expect(stage.modelFx.get(miku)).toBe("hologram")
    await play(6, 9)
    expect(miku.destroyed).toBe(false)
  })

  test("nothing loads after the episode is stopped", async () => {
    const { stage, window, start } = setup(parade, 2)
    await start()
    window.stop()
    window.advance(8)
    await settle()
    expect(stage.loads).toEqual(["miku-1", "rin-1"])
  })
})

// The window leans on private members of the library. An update that renames
// one would quietly bring back loading every costume, so it stops here first.
test("the installed player still has the members the window uses", () => {
  const types = join(dirname(Bun.resolveSync("pjsk-scenario-player", import.meta.dir)), "scenario/stage.d.ts")
  const stage = readFileSync(types, "utf8")
  for (const name of [...STAGE_MAPS, ...STAGE_METHODS, "charLayer"]) expect(stage).toMatch(new RegExp(`^\\s+(private |readonly )?${name}\\b`, "m"))
  const player = readFileSync(join(dirname(types), "../PjskPlayer.d.ts"), "utf8")
  expect(player).toMatch(/^\s+private session\?/m)
})
