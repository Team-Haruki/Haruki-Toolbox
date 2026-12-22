const SHIPPED_PREVIEW = /^(\/sponsor-frames\/[a-z0-9_]+-(?:panel|profile))\.(?:png|jpg)$/

/**
 * The backend's frame catalog names the previews by the format the renderer
 * writes (`…-panel.png`, `…-profile.jpg`); this app ships them as WebP.
 */
export function sponsorFramePreviewUrl(url: string): string {
  return url.replace(SHIPPED_PREVIEW, "$1.webp")
}
