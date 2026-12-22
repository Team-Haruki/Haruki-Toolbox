import type { HarukiDefaultOutfit } from "../vendor/haruki-3d-engine/haruki-3d-engine-costume-shop.js"
import { hairForHead, headForHair, type HeadHairRules } from "./costume-head-hair"
import { pickDefaultOptionId, type CostumeRoleDefaults, type CostumeSlot, type RuntimeCostumeOption } from "./costume-options"

/**
 * What the stage wears: the character's own parts, and the ones borrowed from another character (experimental), which
 * stand in for them. `*From` is the lender; `hairFromHair`, `headFromHead` and `bodyFromUnit` / `bodyFromBody` say
 * which of its parts (`bodyFromUnit` absent: its own unit's; `bodyFromBody` absent: the unit's first default outfit).
 */
export type CostumeOutfit = {
  body: number | null
  head: number | null
  hair: number | null
  hairFrom: number | null
  hairFromHair: number | null
  headFrom: number | null
  headFromHead: number | null
  bodyFrom: number | null
  bodyFromUnit: string | null
  bodyFromBody: number | null
}

export const NOTHING_BORROWED = {
  hairFrom: null,
  hairFromHair: null,
  headFrom: null,
  headFromHead: null,
  bodyFrom: null,
  bodyFromUnit: null,
  bodyFromBody: null,
} as const satisfies Partial<CostumeOutfit>

/** The parts of a role, as far as an outfit is checked against them (CostumeRoleData). */
export type RoleParts = HeadHairRules & {
  options: Record<CostumeSlot, readonly RuntimeCostumeOption[]>
  defaults: CostumeRoleDefaults | null
}

function ownPart(id: number | null, options: readonly RuntimeCostumeOption[], defaultId: number | undefined): number | null {
  return id != null && options.some((option) => option.id === id) ? id : pickDefaultOptionId([...options], defaultId)
}

/**
 * A head and a hair the role's unit lets be worn together, for a pair from a link or another unit it forbids (the
 * engine refuses those): the head keeps its place with the hair it brings, or another it goes with, else it comes off.
 * A full head set covers the hair, so it goes with any: the engine does not check its pairs, though the unit lists some.
 */
function allowedPair(headId: number | null, hairId: number | null, role: RoleParts): { head: number | null; hair: number | null } {
  const forbidden = (head: number | null, hair: number | null) => role.notAvailable.has(`${head}|${hair}`)
  const head = role.options.head.find((option) => option.id === headId)
  if (head == null || head.includesHair || hairId == null || !forbidden(headId, hairId)) {
    return { head: headId, hair: hairId }
  }
  const hairs = role.options.hair.map((option) => option.id)
  const brought = hairForHead(head, hairId, role, new Set(hairs))
  const hair = [brought, role.defaults?.hairCostume3dId ?? null, ...hairs]
    .find((id) => id != null && hairs.includes(id) && !forbidden(head.id, id))
  return hair != null
    ? { head: head.id, hair }
    : { head: headForHair(head, hairId, role, role.options.head, role.defaults?.headCostume3dId ?? null), hair: hairId }
}

/** The character's stock outfit, nothing borrowed. */
export function defaultOutfit(role: RoleParts): CostumeOutfit {
  return settleOwnParts({ body: null, head: null, hair: null, ...NOTHING_BORROWED }, role)
}

/** The outfit with every own part one the role has (the stock one for an empty or unknown id), head and hair a pair. */
export function settleOwnParts(outfit: CostumeOutfit, role: RoleParts): CostumeOutfit {
  const { options, defaults } = role
  const pair = allowedPair(
    ownPart(outfit.head, options.head, defaults?.headCostume3dId),
    ownPart(outfit.hair, options.hair, defaults?.hairCostume3dId),
    role,
  )
  return { ...outfit, ...pair, body: ownPart(outfit.body, options.body, defaults?.bodyCostume3dId) }
}

/**
 * One costume's parts over the character's stock outfit, for a preview. A hair without a head of its own shows without
 * the stock head it cannot go with; an unknown part is kept, so the preview fails rather than show something else.
 */
export function dressCostume(
  parts: Pick<CostumeOutfit, "body" | "head" | "hair">,
  role: RoleParts,
): { body: number; head: number; hair: number } | null {
  const { defaults, options } = role
  if (defaults == null) {
    return null
  }
  let head: number | null = parts.head ?? defaults.headCostume3dId
  if (parts.hair != null && parts.head == null) {
    const stock = options.head.find((option) => option.id === head) ?? null
    head = headForHair(stock, parts.hair, role, options.head, null) ?? head
  }
  const pair = allowedPair(head, parts.hair ?? defaults.hairCostume3dId, role)
  return pair.head != null && pair.hair != null
    ? { body: parts.body ?? defaults.bodyCostume3dId, head: pair.head, hair: pair.hair }
    : null
}

/**
 * Takes off the borrowed parts that cannot be worn whatever the lenders have: from a character who does not lend to
 * this one, a head without its id, and the hair under a borrowed head (which brings its own).
 */
export function settleLenders(outfit: CostumeOutfit, donorIds: readonly number[]): CostumeOutfit {
  const lends = (id: number | null) => id != null && donorIds.includes(id)
  const next = { ...outfit }
  if (!lends(next.headFrom) || next.headFromHead == null) {
    next.headFrom = null
    next.headFromHead = null
  }
  if (!lends(next.hairFrom) || next.headFrom != null) {
    next.hairFrom = null
    next.hairFromHair = null
  }
  if (!lends(next.bodyFrom)) {
    next.bodyFrom = null
    next.bodyFromUnit = null
    next.bodyFromBody = null
  }
  return next
}

/** Whose part list a borrowed hair or head is checked against; null when neither is worn. */
export function partLender(outfit: CostumeOutfit): number | null {
  return outfit.headFrom ?? outfit.hairFrom
}

/**
 * A borrowed hair or head the lender does not have here (another server, an old link) comes off; a hair without its id
 * becomes the lender's default one.
 */
export function settleLentParts(outfit: CostumeOutfit, lender: Pick<RoleParts, "options" | "defaults">): CostumeOutfit {
  if (outfit.headFrom != null) {
    return lender.options.head.some((option) => option.id === outfit.headFromHead && option.includesHair)
      ? outfit
      : { ...outfit, headFrom: null, headFromHead: null }
  }
  if (outfit.hairFrom != null) {
    const id = outfit.hairFromHair ?? lender.defaults?.hairCostume3dId ?? null
    return lender.options.hair.some((option) => option.id === id)
      ? { ...outfit, hairFromHair: id }
      : { ...outfit, hairFrom: null, hairFromHair: null }
  }
  return outfit
}

/**
 * The same for a borrowed default outfit; the lender's own unit and a unit's first outfit, when a link names them, become
 * the implicit ones. `outfits`: the lender's, its own unit's first.
 */
export function settleLentBody(outfit: CostumeOutfit, outfits: readonly HarukiDefaultOutfit[]): CostumeOutfit {
  if (outfit.bodyFrom == null) {
    return outfit
  }
  const ownUnit = outfits[0]?.unit
  const unit = outfit.bodyFromUnit ?? ownUnit
  const worn = outfits.find((entry) =>
    entry.unit === unit && (outfit.bodyFromBody == null ? entry.preset : entry.bodyCostume3dId === outfit.bodyFromBody))
  return worn != null
    ? { ...outfit, bodyFromUnit: worn.unit === ownUnit ? null : worn.unit, bodyFromBody: worn.preset ? null : worn.bodyCostume3dId }
    : { ...outfit, bodyFrom: null, bodyFromUnit: null, bodyFromBody: null }
}

/** A full head set brings its own hairstyle: under a borrowed hair it comes off. */
export function settleHeadUnderBorrowedHair(outfit: CostumeOutfit, role: RoleParts): CostumeOutfit {
  const head = role.options.head.find((option) => option.id === outfit.head)
  if (outfit.hairFrom == null || outfit.hair == null || !head?.includesHair) {
    return outfit
  }
  return { ...outfit, head: headForHair(head, outfit.hair, role, role.options.head, role.defaults?.headCostume3dId ?? null) }
}
