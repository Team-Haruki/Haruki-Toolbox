// Which Live2D costumes an episode needs at each of its lines, read from the
// scenario alone. Appearances name their costume only when it changes; an empty
// one means the character's last.

import { Action, LayoutType, type ScenarioSceneData } from "pjsk-scenario-player"

/** How a character stands on the stage; hidden ones keep their look for their next entrance. */
export interface CharacterLook {
  costume: string
  side: number
  offsetX: number
  motion: string
  facial: string
  visible: boolean
}

export interface CostumeUse {
  costume: string
  characterId: number
}

type Snippet = ScenarioSceneData["Snippets"][number]

function enter(scn: ScenarioSceneData, cast: Map<number, CharacterLook>, snippet: Snippet): CostumeUse | null {
  const layout = snippet.Action === Action.CharacterLayout ? scn.LayoutData[snippet.ReferenceIndex] : undefined
  if (layout?.Type !== LayoutType.Apper) return null
  const last = cast.get(layout.Character2dId)
  const costume = layout.CostumeType || last?.costume
  if (!costume) return null
  cast.set(layout.Character2dId, {
    costume,
    side: layout.SideTo,
    offsetX: layout.SideToOffsetX,
    motion: layout.MotionName || last?.motion || "",
    facial: layout.FacialName || last?.facial || "",
    visible: true,
  })
  return { costume, characterId: layout.Character2dId }
}

/** Everyone seen so far, as they are once snippets [0, end) have run (what the library's jump rebuilds). */
export function castAt(scn: ScenarioSceneData, end: number): Map<number, CharacterLook> {
  const cast = new Map<number, CharacterLook>()
  for (const layout of scn.FirstLayout ?? []) {
    cast.set(layout.Character2dId, {
      costume: layout.CostumeType,
      side: layout.PositionSide,
      offsetX: layout.OffsetX,
      motion: layout.MotionName,
      facial: layout.FacialName,
      visible: true,
    })
  }
  const pose = (id: number, motion: string, facial: string) => {
    const look = cast.get(id)
    if (!look) return
    if (motion) look.motion = motion
    if (facial) look.facial = facial
  }
  for (const snippet of scn.Snippets.slice(0, end)) {
    if (snippet.Action === Action.Talk) {
      for (const motion of scn.TalkData[snippet.ReferenceIndex]?.Motions ?? []) {
        pose(motion.Character2dId, motion.MotionName, motion.FacialName)
      }
      continue
    }
    if (enter(scn, cast, snippet)) continue
    if (snippet.Action !== Action.CharacterLayout && snippet.Action !== Action.CharacterMotion) continue
    const layout = scn.LayoutData[snippet.ReferenceIndex]
    if (!layout) continue
    const look = cast.get(layout.Character2dId)
    if (snippet.Action === Action.CharacterLayout && layout.Type === LayoutType.Hide) {
      if (look) look.visible = false
    } else if (snippet.Action === Action.CharacterLayout && layout.Type === LayoutType.Move) {
      if (look) Object.assign(look, { side: layout.SideTo, offsetX: layout.SideToOffsetX })
    } else pose(layout.Character2dId, layout.MotionName, layout.FacialName)
  }
  return cast
}

/**
 * The costumes to have ready at snippet `index`: every one on the stage, then
 * the ones that enter next, until there are `keep`.
 */
export function costumesAhead(scn: ScenarioSceneData, index: number, keep: number): CostumeUse[] {
  const cast = castAt(scn, index)
  const ahead = new Map<string, CostumeUse>()
  for (const [characterId, look] of cast) {
    if (look.visible && look.costume) ahead.set(look.costume, { costume: look.costume, characterId })
  }
  for (let i = index; i < scn.Snippets.length && ahead.size < keep; i++) {
    const use = enter(scn, cast, scn.Snippets[i]!)
    if (use && !ahead.has(use.costume)) ahead.set(use.costume, use)
  }
  return [...ahead.values()]
}
