import { Action, LayoutType, Progress, type ScenarioSceneData, type SnippetCharacterLayout } from "pjsk-scenario-player"

const IDS: Record<string, number> = { miku: 1, rin: 2, len: 3, luka: 4, meiko: 5, kaito: 6 }

type Step =
  | [kind: "show", who: string, costume?: string]
  | [kind: "hide", who: string]
  | [kind: "pose", who: string, motion: string]
  | [kind: "talk"]

export const characterId = (who: string) => IDS[who]!

/** A scenario of entrances, exits and poses for tests; `show` wears "<who>-1" unless told otherwise ("" = the last one). */
export function episode(options: { first?: string[] }, ...steps: Step[]): ScenarioSceneData {
  const layouts: SnippetCharacterLayout[] = []
  const snippets = steps.map(([kind, who, detail], index) => {
    const action = kind === "talk" ? Action.Talk : kind === "pose" ? Action.CharacterMotion : Action.CharacterLayout
    const snippet = { Index: index, Action: action, ProgressBehavior: Progress.WaitFinished, ReferenceIndex: 0, Delay: 0 }
    if (kind === "talk") return snippet
    snippet.ReferenceIndex = layouts.length
    layouts.push({
      Type: kind === "show" ? LayoutType.Apper : kind === "hide" ? LayoutType.Hide : LayoutType.None,
      SideFrom: 4,
      SideFromOffsetX: 0,
      SideTo: 4,
      SideToOffsetX: 0,
      DepthType: 0,
      Character2dId: characterId(who!),
      CostumeType: kind === "show" ? (detail ?? `${who}-1`) : "",
      MotionName: kind === "pose" ? detail! : "",
      FacialName: "",
      MoveSpeedType: 0,
    })
    return snippet
  })
  return {
    ScenarioId: "test",
    AppearCharacters: [],
    FirstLayout: (options.first ?? []).map((who) => ({
      PositionSide: 4,
      Character2dId: characterId(who),
      CostumeType: `${who}-1`,
      MotionName: "stand",
      FacialName: "smile",
      OffsetX: 0,
    })),
    FirstBgm: "",
    FirstBackground: "",
    FirstCharacterLayoutMode: 0,
    Snippets: snippets,
    TalkData: [],
    LayoutData: layouts,
    SoundData: [],
    SpecialEffectData: [],
    ScenarioSnippetCharacterLayoutModes: [],
  }
}
