/** The highest value an entry can take; undefined for one the region does not have. */
export type OverrideMax = (id: number) => number | undefined

/**
 * An override list as the form keeps it: one text per card, character or gate,
 * under its id. A blank text is no override.
 */
export type OverrideInputs = Record<string, string>

/** The usable rows of a list. Without `maxOf` every id and level goes: the run checks them against the game data. */
export function readOverrideInputs(
  inputs: OverrideInputs,
  { min = 1, maxOf = () => Infinity }: { min?: number; maxOf?: OverrideMax } = {},
): Array<{ id: number; value: number }> {
  return Object.entries(inputs)
    .filter(([, value]) => value.trim() !== "")
    .map(([id, value]) => ({ id: Number(id), value: Number(value) }))
    .filter(({ id, value }) => {
      const max = maxOf(id)
      return max != null && Number.isInteger(value) && value >= min && value <= max
    })
}

/** The list with the entries a region does not have left out and the others within its maximum. */
export function clampOverrideInputs(
  inputs: OverrideInputs,
  { min = 1, maxOf }: { min?: number; maxOf: OverrideMax },
): OverrideInputs {
  const clamped = Object.entries(inputs).flatMap(([id, value]) => {
    const max = maxOf(Number(id))
    const level = Number(value)
    return max != null && value.trim() !== "" && Number.isInteger(level) && level >= min
      ? [[id, String(Math.min(level, max))]]
      : []
  })
  return Object.fromEntries(clamped)
}
