/** Master data keeps playLevel numeric even when the chart is labelled with a plus. */
export type MusicLevel = {
  playLevel: number | null
  isPlus?: boolean
}

/** A sort/filter key only. Never pass the half step to score calculations or the UI. */
export function musicLevelOrder(stat: MusicLevel | null | undefined): number | null {
  if (stat?.playLevel == null || !Number.isFinite(stat.playLevel)) {
    return null
  }
  return stat.playLevel + (stat.isPlus === true ? 0.5 : 0)
}

export function formatMusicLevel(order: number): string {
  return order % 1 === 0.5 ? `${Math.floor(order)}+` : String(order)
}

export function musicLevelLabel(stat: MusicLevel | null | undefined): string | null {
  const order = musicLevelOrder(stat)
  return order == null ? null : formatMusicLevel(order)
}

export function parseMusicLevel(text: string | null): number | null {
  const match = text?.trim().match(/^(\d+)([+＋]?)$/)
  if (!match) {
    return null
  }
  const level = Number(match[1])
  return level >= 1 && level <= 99 ? musicLevelOrder({ playLevel: level, isPlus: !!match[2] }) : null
}
