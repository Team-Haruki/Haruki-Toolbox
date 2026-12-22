/**
 * Hand-written declarations for the vendored Haruki 3D CostumeShop entry
 * (`haruki-3d-engine/costume_shop` of the Haruki-3D engine). Mirrors its docs/api.md: the kernel, the content it
 * reads (AssetBundleInfo, original bundles, master rows), createMirrorContent and listRoleParts.
 */

export type HarukiOriginalAssetBundleElement = {
  bundleName: string
  cacheFileName: string
  cacheDirectoryName: string
  hash: string
  category: string
  crc: number
  fileSize: number
  dependencies: string[]
  paths: string[]
  isBuiltin: boolean
  isRelocate: boolean
}

/** Bytes, or a URL the kernel fetches. */
export type HarukiOriginalBytesSource = ArrayBuffer | ArrayBufferView | Blob | Response | string | URL

/** Original master rows of one character's load (whole tables are accepted too). */
export type HarukiCostumeMasterData = {
  version?: string
  gameCharacters: unknown[]
  gameCharacterUnits: unknown[]
  gameCharacterUnit3dMotions: unknown[]
  character3ds: unknown[]
  costume3ds: unknown[]
  costume3dModels: unknown[]
  costume3dModelNotAvailablePatterns: unknown[]
  costume3dModelDefaultHairs: unknown[]
}

export type HarukiCostumeShopContent = {
  /** The version's AssetBundleInfo (decrypted MessagePack, or ROW JSON); a function is asked each time it is read. */
  assetBundleInfo:
    | HarukiOriginalBytesSource
    | ((context: { signal: AbortSignal }) => HarukiOriginalBytesSource | Promise<HarukiOriginalBytesSource>)
  /** One original bundle: decrypted UnityFS or the CDN's encrypted bytes, or a URL serving either. */
  provideBundle(
    bundle: HarukiOriginalAssetBundleElement,
    context: { version: string; signal: AbortSignal },
  ): HarukiOriginalBytesSource | Promise<HarukiOriginalBytesSource>
  provideMasterData(characterId: number): HarukiCostumeMasterData | Promise<HarukiCostumeMasterData>
  /** Where `ui/archive-background/*` is served, for the "archive" background only. */
  archiveBackgroundBaseUrl?: string
  /** How much the kernel keeps to use again, in bytes (defaults: 384 MB of opened bundles, 128 MB of built parts). */
  cache?: { bundleBytes?: number; partBytes?: number }
}

export type MirrorContentOptions = {
  masterBaseUrl?: string
  /** "characters": `master/characters/<id>.json`, one character's rows per request (the Toolbox backend). */
  masterLayout?: "tables" | "characters"
  archiveBackgroundBaseUrl?: string
  /** Reads `current.json` and the master rows (default: the page's fetch). */
  fetch?: (url: string) => Promise<Response>
}

/** A content read from a raw-bundle mirror tree (`current.json`, `catalogs/`, `bundles/`, `master/`). */
export declare function createMirrorContent(baseUrl: string, options?: MirrorContentOptions): Promise<HarukiCostumeShopContent>

/**
 * Ends a content nobody reads any more: its worker, catalog, opened bundles and kept parts. Destroy its kernels first;
 * requests still waiting fail. A later use of the same object starts afresh.
 */
export declare function releaseCostumeShopContent(content: HarukiCostumeShopContent): void

export type HarukiRolePart = {
  costume3dId: number
  characterId: number
  /** "body", "head", "hair" or "head_optional". */
  partType: string
  unit: string | null
  status: "ready" | "empty" | "missing"
  packagePath: string
  headCostume3dAssetbundleType: string | null
  name: string | null
  colorId: number | null
  colorName: string | null
  costume3dGroupId: number | null
  thumbnailAssetbundleName: string | null
}

export type HarukiRoleParts = {
  /** The role's character3ds preset. */
  role: {
    roleId: number
    characterId: number
    unit: string | null
    bodyCostume3dId: number
    headCostume3dId: number
    hairCostume3dId: number
    characterHeightMeters: number
  }
  /** The character's units (gameCharacterUnits order), each a role `<characterId>:<unit>`; a Virtual Singer has six. */
  units: string[]
  /** The character's own costumes (another character's costume a preset reuses is not listed). */
  parts: HarukiRolePart[]
  /** Head / hair pairs of the role's unit that cannot be worn together (costume3dModelNotAvailablePatterns). */
  notAvailablePatterns: { headCostume3dId: number; hairCostume3dId: number }[]
  /** The hair each head of the role's unit brings (costume3dModelDefaultHairs). */
  defaultHairs: { headCostume3dId: number; hairCostume3dId: number }[]
  /** Every motion the content has, for any role: a recipe's motionRoleId / motionType. */
  motions: HarukiMotionEntry[]
  /** The master data's costume3dSources rows of the character, as given (empty when the content has none). */
  sources: HarukiCostumeSource[]
}

/** Where a costume comes from (the Haruki mirror's master slices; the kernel does not read it). */
export type HarukiCostumeSource = {
  costume3dId: number
  /** The original source: "card", "initial", "shop", "gacha", "pass", "pack", "event" or "other". */
  source: string
  /** A card's supply: "normal" (permanent) or "limited". */
  cardSupply?: "normal" | "limited"
  /** The character whose card brings the costume's series, or the costume's own (initial costumes). */
  originCharacterId?: number
  /** The year the original came out (jp's, for a costume jp has too). */
  year?: number
  /** A region's exclusive costume (jp has none like it): the regions that have it. */
  regions?: string[]
  /** A costume the region has not released yet: when it does (ms). */
  releaseAt?: number
}

export type HarukiMotionEntry = {
  motionType: "costume" | "result" | "preview"
  /** `<characterId>:<unit>`; for a preview loop, the first unit of that figure. */
  motionRoleId: string
  /** The unit's character and unit; null for a preview loop. */
  characterId: number | null
  unit: string | null
  figure: "ladies" | "mens" | null
}

/** The role's preset and parts, without loading a bundle (shares the kernel's worker for the same content). */
export declare function listRoleParts(content: HarukiCostumeShopContent, roleId: string): Promise<HarukiRoleParts>

/** A character's default outfit: a unit role's preset body, or a later default outfit of the unit (body_default_*_v2). */
export type HarukiDefaultOutfit = {
  /** Pass as the recipe's bodyFromUnit. */
  unit: string
  /** Pass as the recipe's bodyFromCostume3dId (unneeded for the preset). */
  bodyCostume3dId: number
  /** The unit role's preset body (the first default outfit). */
  preset: boolean
  name: string | null
  thumbnailAssetbundleName: string | null
}

/**
 * A character's default outfits, own unit first: per unit the CostumeShop offers it (Miku's six, every other its one) the
 * preset body, then the unit's other default outfits by id.
 */
export declare function listDefaultOutfits(content: HarukiCostumeShopContent, characterId: number): Promise<HarukiDefaultOutfit[]>

export type Haruki3DKernelOptions = {
  canvas: HTMLCanvasElement
  content: HarukiCostumeShopContent
  background?: "transparent" | "archive"
}

export type HarukiRenderRecipe = {
  /** `<characterId>:<unit>`, e.g. `14:theme_park`. */
  roleId: string
  bodyCostume3dId: number
  headCostume3dId: number
  headPackagePath?: string | null
  hairCostume3dId: number
  headOptionalCostume3dId?: number | null
  motionRoleId?: string | null
  motionType?: "costume" | "result" | "preview" | null
  /**
   * Experimental: wear a hairstyle of this character instead of hairCostume3dId, recoloured with the colours of the
   * role character's own default hair and fitted to the role's face.
   */
  hairFromCharacterId?: number | null
  /** With hairFromCharacterId: which of its hairs (a hair costume3dId of its own role); absent: its default. */
  hairFromCostume3dId?: number | null
  /**
   * Experimental: headCostume3dId is a complete head (head_and_hair) of this character, its hair recoloured like a
   * borrowed hair and its accessories as they are.
   */
  headFromCharacterId?: number | null
  /** Experimental: wear this character's default outfit (its preset body, in its own figure) instead of the body. */
  bodyFromCharacterId?: number | null
  /** With bodyFromCharacterId: the unit whose default outfit (Miku has one per unit); absent: the lender's own unit. */
  bodyFromUnit?: string | null
  /** With bodyFromCharacterId: which of that unit's default outfits (listDefaultOutfits); absent: the unit's preset. */
  bodyFromCostume3dId?: number | null
}

/**
 * A head accessory alone: only its bundle is read (no body, face, hair or motion), shown in its authored pose,
 * centred and framed on its own (view yaw, zoom and height offset apply). A following character recipe loads the
 * character again.
 */
export type HarukiHeadOptionalRecipe = {
  kind: "head_optional"
  roleId: string
  /** Its head_optional costume3dId in that role's registry. */
  headOptionalCostume3dId: number
}

/** The view framing in effect: zoom and the height offset in metres. */
export interface HarukiViewFraming {
  zoom: number
  heightOffset: number
}

export interface Haruki3DKernel {
  prepare(recipe: HarukiRenderRecipe | HarukiHeadOptionalRecipe): Promise<void>
  load(recipe: HarukiRenderRecipe | HarukiHeadOptionalRecipe): Promise<void>
  play(): void
  pause(): void
  resize(width: number, height: number): void
  /** Rotates the CostumeShop CameraRoot without moving the character skeleton. */
  setViewYawDegrees(degrees: number): void
  /**
   * Zoom, clamped to 0.5..3: 1 is the game's initial (nearest) view, 0.5 its farthest (the whole character), above 1
   * closer than the game. Re-clamps the height offset to the new zoom. -> the framing applied.
   */
  setViewZoom(zoom: number): HarukiViewFraming
  /**
   * Slides the view up or down from its start (the head) by metres, within the game's camera limits at the zoom
   * (down to the feet; widened past zoom 1 so the frame's edges reach as far). -> the framing applied.
   */
  setViewHeightOffset(metres: number): HarukiViewFraming
  setBackground(background: "transparent" | "archive"): Promise<void>
  /**
   * The current frame as a PNG rendered off screen `height` pixels high (default 2048; the width follows the canvas),
   * supersampled, the outline at the game's width, the background as set. The canvas is not touched.
   */
  captureImage(options?: { height?: number }): Promise<Blob>
  /**
   * "all": the whole character; "head_optional": only the worn head accessory, taken off the character and framed on
   * its own (kept across load()). Redraws when paused.
   */
  setPartDisplay(display: "all" | "head_optional"): void
  destroy(): Promise<void>
}

/** The height in metres the viewer's square frame shows at the character at a zoom (for turning a drag into metres). */
export declare function studioViewFrameHeight(zoom: number): number

export declare function createHaruki3DKernel(options: Haruki3DKernelOptions): Haruki3DKernel
