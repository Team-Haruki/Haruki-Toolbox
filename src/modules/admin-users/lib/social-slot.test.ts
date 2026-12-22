import { describe, expect, it } from "bun:test"
import { MAX_AUTHORIZED_SOCIAL_SLOTS, pickFreeSocialSlot } from "./social-slot"

describe("pickFreeSocialSlot", () => {
  it("takes the lowest free slot, also between used ones", () => {
    expect(pickFreeSocialSlot([])).toBe(1)
    expect(pickFreeSocialSlot([{ id: 1 }, { id: 2 }, { id: 4 }])).toBe(3)
    expect(pickFreeSocialSlot([{ id: "1" }, { id: "2" }])).toBe(3)
  })

  it("has none left when every slot is used", () => {
    const all = Array.from({ length: MAX_AUTHORIZED_SOCIAL_SLOTS }, (_, index) => ({ id: index + 1 }))
    expect(pickFreeSocialSlot(all)).toBeNull()
  })
})
