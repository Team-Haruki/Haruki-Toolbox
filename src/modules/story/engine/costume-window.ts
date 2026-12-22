// Keeps an episode's Live2D costumes to the ones it needs next. The player
// library loads every costume of an episode before the first line and frees
// none until the episode ends; each takes over 20 MB of texture memory, and
// long episodes have up to 50. This window sits on the library's stage: it
// loads the costumes the coming lines show and frees the ones left behind,
// whose characters return posed as they went.
//
// The library offers no way to do this, so the window reaches into its stage
// (the members below, checked by costume-window.test.ts against the installed
// version). Without them it stays out of the way and the library loads all.

import type { PjskPlayer, ScenarioSceneData } from "pjsk-scenario-player"
import { castAt, costumesAhead, type CostumeUse } from "./costume-plan"

interface Model {
  readonly display: { parent: unknown }
  opacity: number
  destroy(): void
}

/** The part of the library's private `Stage` used here. */
export interface CostumeStage {
  chars: Map<number, { costume: string; cm: Model }>
  modelCache: Map<string, Model>
  loading: Map<string, unknown>
  modelFx: Map<Model, unknown>
  charLayer: { removeChild(child: unknown): unknown }
  loadCostume(costume: string, characterId: number): Promise<Model | null>
  preloadAll(
    costumes: { Character2dId: number; CostumeType: string }[],
    first: ReadonlySet<string>,
    progress?: (...args: never[]) => void,
  ): Promise<void>
  place(
    characterId: number,
    costume: string,
    side: number,
    offsetX: number,
    motion: string,
    facial: string,
    visible: boolean,
  ): Promise<void>
  appear(characterId: number, costume: string, ...rest: unknown[]): Promise<void>
  appearSlide(characterId: number, costume: string, ...rest: unknown[]): Promise<void>
  attachModelEffect(characterId: number, kind: string, intensity?: number): void
}

export const STAGE_MAPS = ["chars", "modelCache", "loading", "modelFx"] as const
export const STAGE_METHODS = ["loadCostume", "preloadAll", "place", "appear", "appearSlide", "attachModelEffect"] as const

/** The stage of the episode the player is loading; null when the library is not the one this file knows. */
export function costumeStageOf(player: PjskPlayer): CostumeStage | null {
  const stage = (player as unknown as { session?: { stage?: Record<string, unknown> } }).session?.stage
  if (!stage || !stage.charLayer) return null
  const known = STAGE_MAPS.every((name) => stage[name] instanceof Map)
    && STAGE_METHODS.every((name) => typeof stage[name] === "function")
  return known ? (stage as unknown as CostumeStage) : null
}

/** A costume left behind stays this long: the fade or slide it left with takes less than a second. */
const IDLE_MS = 2000

export class CostumeWindow {
  private readonly stage: CostumeStage
  private readonly scn: ScenarioSceneData
  private readonly keep: number
  private readonly now: () => number
  private index: number
  private wanted: CostumeUse[]
  /**
   * Characters without a model on the stage: `false` for one whose model was let go, who comes back hidden,
   * `true` for one who should be seen but whose costume did not load in time. Both return posed as they went.
   */
  private readonly away = new Map<number, boolean>()
  private readonly idleSince = new Map<string, number>()
  private readonly failed = new Set<string>()
  private readonly place: CostumeStage["place"]
  private filling = false
  private stopped = false
  /** The episode continues from a later line: nothing of its first one is shown. */
  private holding: boolean

  /** `keep`: costumes in memory at a time (more only while more are on the stage). */
  constructor(stage: CostumeStage, scn: ScenarioSceneData, keep: number, startAt = 0, now: () => number = Date.now) {
    this.stage = stage
    this.scn = scn
    this.keep = keep
    this.now = now
    this.index = startAt
    this.holding = startAt > 0
    this.wanted = costumesAhead(scn, startAt, keep)
    const { preloadAll, place, appear, appearSlide, attachModelEffect } = stage
    this.place = place.bind(stage)

    stage.preloadAll = (_all, _first, progress) =>
      preloadAll.call(
        stage,
        this.wanted.map((use) => ({ Character2dId: use.characterId, CostumeType: use.costume })),
        new Set(this.wanted.map((use) => use.costume)),
        progress,
      )
    // a jump places everyone seen so far; the hidden ones need not be waited for
    stage.place = async (id, costume, side, offsetX, motion, facial, visible) => {
      if (visible || (stage.modelCache.has(costume) && this.isWanted(costume))) {
        return this.showOrCatchUp(id, costume, () => this.place(id, costume, side, offsetX, motion, facial, visible))
      }
      this.away.set(id, false)
    }
    stage.appear = async (id, costume, ...rest) => {
      if (this.holding) return
      await this.bringBack(id, costume)
      return this.showOrCatchUp(id, costume, () => appear.call(stage, id, costume, ...rest))
    }
    stage.appearSlide = async (id, costume, ...rest) => {
      await this.bringBack(id, costume)
      return this.showOrCatchUp(id, costume, () => appearSlide.call(stage, id, costume, ...rest))
    }
    stage.attachModelEffect = (id, kind, intensity) => {
      if (!this.away.has(id)) return attachModelEffect.call(stage, id, kind, intensity)
      void this.bringBack(id).then(() => attachModelEffect.call(stage, id, kind, intensity))
    }
  }

  /** Snippet `index` started. */
  advance(index: number) {
    this.moveTo(index)
    this.sweep(IDLE_MS)
    void this.fill()
  }

  /** `jump` rebuilds the stage as of snippet `index`. */
  jump(index: number, jump: () => void) {
    this.holding = false
    this.away.clear()
    this.moveTo(index)
    jump()
    // the stage is empty and its animations are cancelled: nothing holds the old costumes
    this.sweep(0)
    void this.fill()
  }

  stop() {
    this.stopped = true
  }

  private moveTo(index: number) {
    this.index = index
    this.wanted = costumesAhead(this.scn, index, this.keep)
  }

  private isWanted(costume: string) {
    return this.wanted.some((use) => use.costume === costume)
  }

  /** Load what is wanted and not there yet, one costume after another. */
  private async fill() {
    if (this.filling) return
    this.filling = true
    for (let use = this.nextMissing(); use; use = this.nextMissing()) {
      const { costume, characterId } = use
      // a costume that failed is left to its own entrance, which asks again
      if (!(await this.stage.loadCostume(costume, characterId))) this.failed.add(costume)
      else for (const id of [...this.away.keys()]) await this.bringBack(id, costume)
    }
    this.filling = false
  }

  private nextMissing(): CostumeUse | undefined {
    if (this.stopped) return undefined
    return this.wanted.find(({ costume }) => !this.stage.modelCache.has(costume) && !this.failed.has(costume))
  }

  /**
   * Runs `show`, which fails when the costume does not load in time. The library would lose the character,
   * or at the first line and in a jump stop the story. It goes on instead, and they join it when a costume
   * still on its way arrives, or else at their next entrance.
   */
  private async showOrCatchUp(id: number, costume: string, show: () => Promise<void>) {
    try {
      await show()
    } catch (error) {
      console.warn("costume not ready", costume, error)
      this.away.set(id, true)
      if (!this.stage.loading.has(costume)) return
      void this.stage.loadCostume(costume, id).then((model) => model && this.bringBack(id, costume))
    }
  }

  /** Puts a character without a model on the stage again, unless `costume` is a new one. */
  private async bringBack(id: number, costume?: string) {
    const due = this.away.get(id)
    if (due === undefined) return
    // one who should be seen has had their entrance, which may be the current snippet
    const look = castAt(this.scn, due ? this.index + 1 : this.index).get(id)
    if (!look || (costume && costume !== look.costume)) return
    this.away.delete(id)
    if (this.stage.chars.has(id)) return
    try {
      await this.place(id, look.costume, look.side, look.offsetX, look.motion, look.facial, due && look.visible)
    } catch {
      this.away.set(id, due)
    }
  }

  /** Free the costumes there is no room for, those left behind longest first. */
  private sweep(idleMs: number) {
    const now = this.now()
    const idle: string[] = []
    for (const [costume, model] of this.stage.modelCache) {
      const shown = model.opacity > 0 && !!model.display.parent
      if (this.isWanted(costume) || shown || this.stage.modelFx.has(model)) this.idleSince.delete(costume)
      else {
        idle.push(costume)
        if (!this.idleSince.has(costume)) this.idleSince.set(costume, now)
      }
    }
    const since = (costume: string) => this.idleSince.get(costume) ?? now
    idle.sort((a, b) => since(a) - since(b))
    const excess = idle.length - Math.max(0, this.keep - this.wanted.length)
    for (const costume of idle.slice(0, Math.max(0, excess))) if (now - since(costume) >= idleMs) this.free(costume)
  }

  private free(costume: string) {
    const { chars, charLayer, loading, modelCache } = this.stage
    const model = modelCache.get(costume)
    if (!model) return
    for (const [id, character] of chars) {
      if (character.cm !== model) continue
      charLayer.removeChild(model.display)
      chars.delete(id)
      this.away.set(id, false)
    }
    modelCache.delete(costume)
    loading.delete(costume)
    this.idleSince.delete(costume)
    model.destroy()
  }
}
