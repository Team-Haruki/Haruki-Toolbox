/** The five card attributes. */
export const SEKAI_CARD_ATTRS = ["cute", "cool", "pure", "happy", "mysterious"] as const

export type SekaiCardAttr = (typeof SEKAI_CARD_ATTRS)[number]

/** Representative colours (approximate in-game palette). */
const CARD_ATTR_COLORS: Record<SekaiCardAttr, string> = {
  cute: "#FF6BA1",
  cool: "#4270F5",
  pure: "#46C74C",
  happy: "#FFA928",
  mysterious: "#B24BDD",
}

export function isSekaiCardAttr(value: unknown): value is SekaiCardAttr {
  return typeof value === "string" && (SEKAI_CARD_ATTRS as readonly string[]).includes(value)
}

/** The attribute, or null for none and for one this build does not know. */
export function readSekaiCardAttr(value: unknown): SekaiCardAttr | null {
  const attr = normalizeAttrName(value)
  return isSekaiCardAttr(attr) ? attr : null
}

/** The attribute's key; "" for no attribute (`any`, absent). Unknown attributes pass through. */
export function normalizeAttrName(value: unknown): string {
  const attr = typeof value === "string" ? value.trim().toLowerCase() : ""
  return attr === "any" ? "" : attr
}

/** The attribute's colour, or null for an attribute this build does not know. */
export function resolveCardAttrColor(attr: string | null | undefined): string | null {
  return isSekaiCardAttr(attr) ? CARD_ATTR_COLORS[attr] : null
}
