/**
 * The Live2D Cubism Core the story player runs: this exact file, served with
 * the app and not from the game asset hosts, so what those hosts store never
 * runs as code here. It is proprietary, "Redistributable Code" under
 * https://www.live2d.com/eula/live2d-proprietary-software-license-agreement_en.html
 * (section 5): it may reach the reader unchanged as part of the site, but does
 * not belong in this MIT repository. `scripts/cubism-core-plugin.ts` fetches
 * it for a build and refuses any other file.
 *
 * To update: put the new file on the asset hosts, then its version and SHA-256
 * here.
 */
const SHA256 = "25ae938cb4fe282ce189b357bcc97e603d1e1f7ec78bf04150d401c23cdc792f"

export const CUBISM_CORE = {
  version: "5.1.0",
  sha256: SHA256,
  /** Named after its content, like the rest of the build. */
  fileName: `assets/live2dcubismcore-${SHA256.slice(0, 8)}.js`,
}

export const CUBISM_CORE_URL = `/${CUBISM_CORE.fileName}`
