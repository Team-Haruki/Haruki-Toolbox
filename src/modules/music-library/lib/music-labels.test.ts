import { describe, expect, it } from "bun:test"
import { resolveMusicTagLabelKey } from "./music-labels"

describe("music label keys", () => {
  it("maps known values to i18n keys", () => {
    expect(resolveMusicTagLabelKey("vocaloid")).toBe("musicLibrary.tags.vocaloid")
  })

  it("returns null for unknown values so views can fall back to raw text", () => {
    expect(resolveMusicTagLabelKey("brand_new_tag")).toBeNull()
  })
})
