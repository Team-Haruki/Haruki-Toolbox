import { describe, expect, it } from "bun:test"
import { SEKAI_CARD_ATTRS } from "@/shared/sekai/rules/attributes"
import { resolveCardAttrIconUrl, resolveCardAttrRoundIconUrl } from "./data-sources"

describe("attribute icons", () => {
  it("has one for badges and another for a thumbnail's corner", () => {
    for (const attr of SEKAI_CARD_ATTRS) {
      expect(resolveCardAttrRoundIconUrl(attr)).toBe(`/assets/attr/attr_icon_${attr}.svg`)
      expect(resolveCardAttrIconUrl(attr)).toBe(`/assets/card/attr_${attr}.webp`)
    }
  })
})
