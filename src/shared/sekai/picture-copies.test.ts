import { describe, expect, test } from "bun:test"
import { pictureCopyUrl, pictureOriginalUrl, shownPictureUrl, withPictureCopies } from "./picture-copies"

const CN = "https://sekai-assets-cn03-she01-cdn.haruki.seiunx.com"
const GLOBAL = "https://sekai-assets-haruki.seiunx.net"

describe("pictureCopyUrl", () => {
  test("names the copy on the picture's own host, and back", () => {
    for (const [root, path] of [
      [CN, "jp-assets/startapp/character/member/res023_no040/card_normal"],
      [GLOBAL, "cn-assets/ondemand/gacha/ab_gacha_cn_fz3/screen/texture/bg_gacha_cn_fz3"],
      [CN, "jp-assets/startapp/live2d/model/v1/sub/sub_a/sub_a.2048/texture_00"],
    ]) {
      const copy = `${root}/webp/${path}.webp`
      expect(pictureCopyUrl(`${root}/${path}.png`)).toBe(copy)
      expect(pictureOriginalUrl(copy)).toBe(`${root}/${path}.png`)
    }
  })

  test("is null where there is no copy", () => {
    for (const url of [
      null, undefined, "",
      `${CN}/jp-assets/startapp/thumbnail/costume/cos0001_body.png`,
      `${GLOBAL}/jp-assets/startapp/live/note/custom01/textures/noteskin/a.png`,
      `${CN}/jp-assets/story-player/v1/ui/menu/btn.png`,
      `${CN}/asset-probe.png`,
      `${CN}/jp-assets/ondemand/music/long/a/a.mp3`,
      "https://images.haruki.seiunx.com/sekai-toolbox/static_images/card/attr_cute.png",
      "/rank-border/honor/frame_degree_m_1.png",
    ]) expect(pictureCopyUrl(url)).toBeNull()
    expect(pictureOriginalUrl(`${CN}/jp-assets/startapp/thumbnail/costume/cos0001_body.webp`)).toBeNull()
  })
})

test("a list of candidates tries each copy before its picture", () => {
  const thumb = `${CN}/en-assets/startapp/thumbnail/chara/res001_no001_normal`
  expect(withPictureCopies([`${thumb}.png`, "/a.png"])).toEqual([
    `${CN}/webp/en-assets/startapp/thumbnail/chara/res001_no001_normal.webp`, `${thumb}.png`, "/a.png",
  ])
  expect(shownPictureUrl("/a.png")).toBe("/a.png")
})
