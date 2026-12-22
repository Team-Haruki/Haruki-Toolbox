import type { EntityId } from "@/types/common"

/** The backend keeps an account's authorised social accounts in slots 1 to 128. */
export const MAX_AUTHORIZED_SOCIAL_SLOTS = 128

/** The lowest slot nobody uses, or null when all are taken. */
export function pickFreeSocialSlot(items: readonly { id: EntityId }[]): number | null {
  const taken = new Set(items.map((item) => Number(item.id)))
  for (let slot = 1; slot <= MAX_AUTHORIZED_SOCIAL_SLOTS; slot += 1) {
    if (!taken.has(slot)) return slot
  }
  return null
}
