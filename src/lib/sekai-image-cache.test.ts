import { describe, expect, test } from "bun:test"
import {
  canServeCachedImage,
  canStoreImage,
  imageCacheKey,
  isCachedSekaiImage,
  needsAnonymousRequest,
} from "@/lib/sekai-image-cache"
import { imageCrossOrigin } from "@/lib/sekai-image-hosts"

const CN = "https://sekai-assets-cn03-she01-cdn.haruki.seiunx.com"
const GLOBAL = "https://sekai-assets-haruki.seiunx.net"
const IMAGES = "https://images.haruki.seiunx.com"

describe("isCachedSekaiImage", () => {
  test("caches catalog images on every asset host", () => {
    expect(isCachedSekaiImage(`${CN}/jp-assets/startapp/thumbnail/chara/res001_no001_normal.png`)).toBe(true)
    expect(isCachedSekaiImage(`${GLOBAL}/jp-assets/ondemand/event_story/event_whip_2024/episode_image/event_whip_2024_01.png`)).toBe(true)
    expect(isCachedSekaiImage("https://images.haruki.seiunx.com/jacket/jacket_s_001.webp?v=2")).toBe(true)
    expect(isCachedSekaiImage(`${CN}/webp/jp-assets/startapp/thumbnail/chara/res001_no001_normal.webp`)).toBe(true)
  })

  test("leaves latency probes and other hosts on the network", () => {
    expect(isCachedSekaiImage(`${CN}/asset-probe.png`)).toBe(false)
    expect(isCachedSekaiImage(`${CN}/asset-probe.png?_latency=1`)).toBe(false)
    expect(isCachedSekaiImage("https://example.com/jp-assets/startapp/thumbnail/a.png")).toBe(false)
    // the retired China mirror host
    expect(isCachedSekaiImage("https://sekai-assets.haruki.seiunx.com/jp-assets/startapp/thumbnail/a.png")).toBe(false)
    expect(isCachedSekaiImage(`${CN}/jp-assets/startapp/live2d/model/v1/main/10_an/10an_normal/10an_normal_3.0_t05.moc3`)).toBe(false)
  })

  test("leaves the story player's textures, backgrounds and sprites to the HTTP cache", () => {
    expect(isCachedSekaiImage(`${CN}/jp-assets/startapp/live2d/model/v2/main/22_rin/v2_22rin_normal/22rin_normal_3.0_f_t04.2048/texture_00.png`)).toBe(false)
    expect(isCachedSekaiImage(`${GLOBAL}/jp-assets/ondemand/scenario/background/bg_a000301/bg_a000301.png`)).toBe(false)
    expect(isCachedSekaiImage(`${CN}/jp-assets/startapp/scenario/background/bg_c000501/bg_c000501.png`)).toBe(false)
    expect(isCachedSekaiImage(`${CN}/jp-assets/story-player/v1/ui/menu/btn.png`)).toBe(false)
    expect(isCachedSekaiImage(`${CN}/webp/jp-assets/ondemand/scenario/background/bg_a000301/bg_a000301.webp`)).toBe(false)
    expect(isCachedSekaiImage(`${CN}/cn-assets/startapp/live2d/model/v1/main/21_miku/21miku_normal/texture_00.png`)).toBe(false)
  })
})

describe("the login cookie", () => {
  test("is left out on the hosts that allow cross-origin reads, and only there", () => {
    expect(imageCrossOrigin(`${CN}/jp-assets/a.png`)).toBe("anonymous")
    expect(imageCrossOrigin(`${GLOBAL}/jp-assets/a.png`)).toBe("anonymous")
    // An anonymous request would be refused: this host sends no CORS header.
    expect(imageCrossOrigin(`${IMAGES}/a.png`)).toBeUndefined()
    for (const other of ["/assets/attr/a.png", "data:image/png;base64,", `${CN}.example.com/a.png`, "", null, undefined]) {
      expect(imageCrossOrigin(other)).toBeUndefined()
    }
  })

  test("is taken out by the worker when the page did not", () => {
    expect(needsAnonymousRequest(`${CN}/jp-assets/a.png`, "no-cors")).toBe(true)
    expect(needsAnonymousRequest(`${CN}/jp-assets/a.png`, "cors")).toBe(false)
    expect(needsAnonymousRequest(`${IMAGES}/a.png`, "no-cors")).toBe(false)
  })
})

describe("what the worker stores", () => {
  test("errors stay out wherever the answer can be read", () => {
    expect(canStoreImage(`${CN}/a.png`, 200)).toBe(true)
    for (const status of [0, 403, 404, 503]) {
      expect(canStoreImage(`${CN}/a.png`, status)).toBe(false)
    }
    expect(canStoreImage(`${IMAGES}/a.png`, 0)).toBe(true)
    expect(canStoreImage(`${IMAGES}/a.png`, 403)).toBe(false)
  })

  test("a retry's answer is stored as the image itself, unless it may be an error", () => {
    expect(imageCacheKey(`${CN}/a.png?_retry=2`)).toBe(`${CN}/a.png`)
    expect(imageCacheKey(`${CN}/a.png?v=2&_retry=2`)).toBe(`${CN}/a.png?v=2`)
    expect(imageCacheKey(`${CN}/a.png?_retry=2&v=2`)).toBe(`${CN}/a.png?v=2`)
    expect(imageCacheKey(`${CN}/a.png?hrk_image_retry=1-99`)).toBe(`${CN}/a.png`)
    expect(imageCacheKey(`${CN}/a.png?v=2`)).toBe(`${CN}/a.png?v=2`)
    expect(imageCacheKey(`${IMAGES}/a.png?_retry=2`)).toBe(`${IMAGES}/a.png?_retry=2`)
  })
})

describe("canServeCachedImage", () => {
  test("an <img> load takes whatever is cached", () => {
    expect(canServeCachedImage("no-cors", "opaque")).toBe(true)
    expect(canServeCachedImage("no-cors", "cors")).toBe(true)
  })

  test("a script reading the image is not handed an opaque copy", () => {
    expect(canServeCachedImage("cors", "opaque")).toBe(false)
    expect(canServeCachedImage("same-origin", "opaque")).toBe(false)
  })

  test("a readable copy serves a script too", () => {
    expect(canServeCachedImage("cors", "cors")).toBe(true)
    expect(canServeCachedImage("cors", "basic")).toBe(true)
  })
})
