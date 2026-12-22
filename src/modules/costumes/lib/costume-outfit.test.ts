import { describe, expect, it } from "bun:test"
import type { RuntimeCostumeOption } from "./costume-options"
import {
  defaultOutfit,
  dressCostume,
  NOTHING_BORROWED,
  partLender,
  settleHeadUnderBorrowedHair,
  settleLenders,
  settleLentBody,
  settleLentParts,
  settleOwnParts,
  type CostumeOutfit,
  type RoleParts,
} from "./costume-outfit"

const option = (id: number, includesHair = false) => ({ id, includesHair, name: `#${id}` }) as RuntimeCostumeOption

/** The unset head of a character (NONE_HEAD_COSTUME3D_IDS). */
const NONE_HEAD = 41
/** A stock outfit (10, the unset head, 30), an accessory 201 the stock hair cannot go with, a full head set 202. */
const role: RoleParts = {
  options: {
    body: [option(10), option(11)],
    head: [option(NONE_HEAD), option(200), option(201), option(202, true)],
    hair: [option(30), option(31), option(32)],
  },
  defaults: { bodyCostume3dId: 10, headCostume3dId: NONE_HEAD, hairCostume3dId: 30 },
  notAvailable: new Set(["201|30", "201|32"]),
  defaultHairs: new Map([[201, 31], [202, 32]]),
}
const outfit = (parts: Partial<CostumeOutfit> = {}): CostumeOutfit =>
  ({ body: 10, head: NONE_HEAD, hair: 30, ...NOTHING_BORROWED, ...parts })

describe("own parts", () => {
  it("resets to the stock outfit with nothing borrowed", () => {
    expect(defaultOutfit(role)).toEqual(outfit())
  })

  it("replaces empty and unknown ids with the stock parts and leaves the rest", () => {
    const worn = outfit({ body: 11, head: null, hair: 999, bodyFrom: 5 })
    expect(settleOwnParts(worn, role)).toEqual(outfit({ body: 11, bodyFrom: 5 }))
  })

  it("gives a forbidden head and hair the hair the head brings", () => {
    expect(settleOwnParts(outfit({ head: 201, hair: 30 }), role)).toEqual(outfit({ head: 201, hair: 31 }))
    expect(settleOwnParts(outfit({ head: 200, hair: 32 }), role)).toEqual(outfit({ head: 200, hair: 32 }))
  })

  it("finds another hair when the brought one is not there, and takes the head off when none goes with it", () => {
    const noDefault = { ...role, defaultHairs: new Map() }
    expect(settleOwnParts(outfit({ head: 201, hair: 30 }), noDefault)).toEqual(outfit({ head: 201, hair: 31 }))
    const none = { ...role, notAvailable: new Set(["201|30", "201|31", "201|32"]) }
    expect(settleOwnParts(outfit({ head: 201, hair: 32 }), none)).toEqual(outfit({ head: NONE_HEAD, hair: 32 }))
  })

  it("keeps a full head set whatever hairs the unit lists against it", () => {
    // Miku school_refusal, set 10000005: listed against both of her hairs, the one it brings is not hers.
    const listed = { ...role, notAvailable: new Set(["202|30", "202|31", "202|32"]) }
    expect(settleOwnParts(outfit({ head: 202, hair: 30 }), listed)).toEqual(outfit({ head: 202, hair: 30 }))
    expect(dressCostume({ body: 11, head: 202, hair: null }, listed)).toEqual({ body: 11, head: 202, hair: 30 })
  })

  it("is settled after one pass", () => {
    for (const worn of [outfit({ head: 201 }), outfit({ head: 202, hair: null }), outfit({ body: null })]) {
      const once = settleOwnParts(worn, role)
      expect(settleOwnParts(once, role)).toEqual(once)
    }
  })
})

describe("dressCostume", () => {
  it("puts a costume's parts over the stock outfit", () => {
    expect(dressCostume({ body: 11, head: null, hair: null }, role)).toEqual({ body: 11, head: NONE_HEAD, hair: 30 })
    expect(dressCostume({ body: 11, head: 201, hair: null }, role)).toEqual({ body: 11, head: 201, hair: 31 })
  })

  it("shows a hair without the stock head that would cover it", () => {
    const covered = { ...role, defaults: { bodyCostume3dId: 10, headCostume3dId: 202, hairCostume3dId: 32 } }
    expect(dressCostume({ body: null, head: null, hair: 31 }, covered)).toEqual({ body: 10, head: NONE_HEAD, hair: 31 })
  })

  it("keeps a part the content does not have, and has nothing without the stock outfit", () => {
    expect(dressCostume({ body: 999, head: null, hair: null }, role)?.body).toBe(999)
    expect(dressCostume({ body: 11, head: null, hair: null }, { ...role, defaults: null })).toBeNull()
  })
})

describe("borrowed parts", () => {
  it("takes off parts from characters who do not lend, and incomplete ones", () => {
    const worn = outfit({ hairFrom: 5, hairFromHair: 50, bodyFrom: 6, bodyFromUnit: "idol", bodyFromBody: 60 })
    expect(settleLenders(worn, [5, 6])).toEqual(worn)
    expect(settleLenders(worn, [5])).toEqual(outfit({ hairFrom: 5, hairFromHair: 50 }))
    expect(settleLenders(outfit({ headFrom: 5 }), [5])).toEqual(outfit())
    expect(settleLenders(outfit({ hairFromHair: 50 }), [5])).toEqual(outfit())
  })

  it("lets a borrowed head replace a borrowed hair", () => {
    const worn = outfit({ hairFrom: 5, hairFromHair: 50, headFrom: 6, headFromHead: 60 })
    expect(settleLenders(worn, [5, 6])).toEqual(outfit({ headFrom: 6, headFromHead: 60 }))
    expect(partLender(worn)).toBe(6)
    expect(partLender(outfit({ hairFrom: 5 }))).toBe(5)
    expect(partLender(outfit({ bodyFrom: 5 }))).toBeNull()
  })

  it("checks a borrowed hair against the lender's, its default when none is named", () => {
    const worn = outfit({ hairFrom: 5, hairFromHair: 31 })
    expect(settleLentParts(worn, role)).toEqual(worn)
    expect(settleLentParts(outfit({ hairFrom: 5 }), role)).toEqual(outfit({ hairFrom: 5, hairFromHair: 30 }))
    expect(settleLentParts(outfit({ hairFrom: 5, hairFromHair: 999 }), role)).toEqual(outfit())
  })

  it("accepts only a full head set of the lender as a borrowed head", () => {
    const worn = outfit({ headFrom: 5, headFromHead: 202 })
    expect(settleLentParts(worn, role)).toEqual(worn)
    expect(settleLentParts(outfit({ headFrom: 5, headFromHead: 200 }), role)).toEqual(outfit())
    expect(settleLentParts(outfit({ headFrom: 5, headFromHead: 999 }), role)).toEqual(outfit())
  })

  it("checks a borrowed outfit against the lender's default outfits", () => {
    const outfits = [
      { unit: "piapro", bodyCostume3dId: 1, preset: true, name: null, thumbnailAssetbundleName: null },
      { unit: "piapro", bodyCostume3dId: 2, preset: false, name: null, thumbnailAssetbundleName: null },
      { unit: "idol", bodyCostume3dId: 3, preset: true, name: null, thumbnailAssetbundleName: null },
    ]
    for (const worn of [
      outfit({ bodyFrom: 21 }),
      outfit({ bodyFrom: 21, bodyFromBody: 2 }),
      outfit({ bodyFrom: 21, bodyFromUnit: "idol" }),
      outfit(),
    ]) {
      expect(settleLentBody(worn, outfits)).toEqual(worn)
    }
    // Named explicitly, the lender's own unit and a unit's first outfit are the implicit ones.
    expect(settleLentBody(outfit({ bodyFrom: 21, bodyFromUnit: "piapro", bodyFromBody: 1 }), outfits)).toEqual(outfit({ bodyFrom: 21 }))
    expect(settleLentBody(outfit({ bodyFrom: 21, bodyFromUnit: "piapro", bodyFromBody: 2 }), outfits)).toEqual(outfit({ bodyFrom: 21, bodyFromBody: 2 }))
    expect(settleLentBody(outfit({ bodyFrom: 21, bodyFromUnit: "idol", bodyFromBody: 3 }), outfits)).toEqual(outfit({ bodyFrom: 21, bodyFromUnit: "idol" }))
    expect(settleLentBody(outfit({ bodyFrom: 21, bodyFromUnit: "street" }), outfits)).toEqual(outfit())
    expect(settleLentBody(outfit({ bodyFrom: 21, bodyFromUnit: "idol", bodyFromBody: 2 }), outfits)).toEqual(outfit())
    expect(settleLentBody(outfit({ bodyFrom: 21 }), [])).toEqual(outfit())
  })

  it("takes a full head set off under a borrowed hair, and keeps an accessory", () => {
    expect(settleHeadUnderBorrowedHair(outfit({ head: 202, hairFrom: 5 }), role)).toEqual(outfit({ hairFrom: 5 }))
    expect(settleHeadUnderBorrowedHair(outfit({ head: 200, hairFrom: 5 }), role)).toEqual(outfit({ head: 200, hairFrom: 5 }))
    expect(settleHeadUnderBorrowedHair(outfit({ head: 202 }), role)).toEqual(outfit({ head: 202 }))
  })
})
