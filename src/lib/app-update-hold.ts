/**
 * What a reload would end although nobody typed anything: playing music, a
 * secret that is shown once, an edited picture. While one of these holds the
 * page, a new version is offered instead of applied in the background.
 */
const holds = new Set<symbol>()

/** Holds the page until the returned function is called. */
export function holdAppUpdate(): () => void {
  const hold = Symbol("app-update-hold")
  holds.add(hold)
  return () => {
    holds.delete(hold)
  }
}

export function isAppUpdateHeld(): boolean {
  return holds.size > 0
}
