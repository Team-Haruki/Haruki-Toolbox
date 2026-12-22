import { describe, expect, it } from "bun:test"
import { resolveCardFullArtUrls } from "./card-assets"

describe("card assets", () => {

  it("prefers ondemand for en and startapp elsewhere in candidate order", () => {
    expect(resolveCardFullArtUrls("en", "res001_no001", false)).toEqual([
      "https://sekai-assets-cn03-she01-cdn.haruki.seiunx.com/en-assets/ondemand/character/member/res001_no001/card_normal.png",
      "https://sekai-assets-cn03-she01-cdn.haruki.seiunx.com/en-assets/startapp/character/member/res001_no001/card_normal.png",
    ])
    expect(resolveCardFullArtUrls("jp", "res001_no001", true)).toEqual([
      "https://sekai-assets-cn03-she01-cdn.haruki.seiunx.com/jp-assets/startapp/character/member/res001_no001/card_after_training.png",
      "https://sekai-assets-cn03-she01-cdn.haruki.seiunx.com/jp-assets/ondemand/character/member/res001_no001/card_after_training.png",
    ])
    expect(resolveCardFullArtUrls("en", "  ", false)).toEqual([])
  })
})
