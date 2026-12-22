import { describe, expect, it } from "bun:test"
import { existsSync, readFileSync } from "node:fs"
import path from "node:path"
import { sponsorFramePreviewUrl } from "./sponsor-frame-preview"

describe("sponsorFramePreviewUrl", () => {
  it("points the catalog's previews at the shipped WebP files", () => {
    expect(sponsorFramePreviewUrl("/sponsor-frames/rgb_thunder-panel.png")).toBe("/sponsor-frames/rgb_thunder-panel.webp")
    expect(sponsorFramePreviewUrl("/sponsor-frames/rgb_thunder-profile.jpg")).toBe("/sponsor-frames/rgb_thunder-profile.webp")
  })

  it("leaves every other address alone", () => {
    for (const url of ["https://cdn.example.test/sponsor-frames/a-panel.png", "/sponsor-frames/a-panel.webp", "/other/a-panel.png", ""]) {
      expect(sponsorFramePreviewUrl(url)).toBe(url)
    }
  })

  it("finds a shipped file for every catalog entry", () => {
    const root = path.resolve(import.meta.dir, "../../../../public")
    const frames = JSON.parse(readFileSync(path.join(root, "sponsor-frames/catalog.json"), "utf8")) as Record<"thumbnail" | "panelPreview" | "profilePreview", string>[]
    for (const frame of frames) {
      for (const url of [frame.thumbnail, frame.panelPreview, frame.profilePreview]) {
        expect(existsSync(path.join(root, sponsorFramePreviewUrl(url)))).toBe(true)
      }
    }
  })
})
