import { installStorageStubs } from "@/core/session/session-test-storage"

/** A raw-bundle mirror of two characters for the unit tests: part lists only, no bundles. */
const UNIT = "light_sound"
const CHARACTER_IDS = [1, 2]

const gameCharacters = CHARACTER_IDS.map((id) => ({
  id, firstName: "", givenName: `#${id}`, unit: UNIT, gender: "female", figure: "ladies", breastSize: "s", height: 160, supportUnitType: "none",
}))
const gameCharacterUnits = CHARACTER_IDS.map((id) => ({
  id, gameCharacterId: id, unit: UNIT, colorCode: "#33aaee", skinColorCode: "#ffeeee", skinShadowColorCode1: "#eedddd", skinShadowColorCode2: "#ddcccc",
}))

/** `<id>01` / `02` bodies, `<id>11` an accessory, `<id>21` a hair. */
const parts = (id: number) => [
  { id: id * 100 + 1, partType: "body", name: "uniform", headType: null },
  { id: id * 100 + 2, partType: "body", name: "casual", headType: null },
  { id: id * 100 + 11, partType: "head", name: "ribbon", headType: "head_only" },
  { id: id * 100 + 21, partType: "hair", name: "own hair", headType: null },
]

function characterSlice(id: number, sources: unknown[]) {
  return {
    version: "1",
    gameCharacters,
    gameCharacterUnits,
    gameCharacterUnit3dMotions: [],
    character3ds: [{ id, characterType: "game_character", characterId: id, unit: UNIT, name: String(id), bodyCostume3dId: id * 100 + 1, headCostume3dId: id * 100 + 11, hairCostume3dId: id * 100 + 21 }],
    costume3ds: parts(id).map((part) => ({ id: part.id, costume3dGroupId: 1000 * part.id, name: part.name, partType: part.partType, colorId: 1, colorName: "", characterId: id, assetbundleName: `cos_${part.partType}` })),
    costume3dModels: parts(id).map((part) => ({ id: part.id, costume3dId: part.id, unit: UNIT, assetbundleName: "01/0001", headCostume3dAssetbundleType: part.headType })),
    costume3dModelNotAvailablePatterns: [],
    costume3dModelDefaultHairs: [],
    costume3dSources: sources,
  }
}

const catalog = {
  version: "1",
  bundles: Object.fromEntries([
    "live_pv/model/characterv2/body/01/0001/ladies_s",
    "live_pv/model/characterv2/face/01/0001",
    "live_pv/model/characterv2/head_optional/01/0001",
  ].map((bundleName) => [bundleName, { bundleName, hash: "h", crc: 0, fileSize: 1, dependencies: [] }])),
}

export type TestMirror = {
  /** The paths asked for, from the region on. */
  requested: string[]
  /** The characters whose slice is not there. */
  missing: Set<number>
  sources: { costume3dId: number; source: string; releaseAt?: number }[]
  /** Puts the real fetch and workers back. */
  restore: () => void
}

/** Answers every raw-bundle request from the test mirror, on empty site storage and without web workers. */
export function serveTestMirror(): TestMirror {
  installStorageStubs()
  const { fetch: realFetch, Worker } = globalThis
  const mirror: TestMirror = {
    requested: [],
    missing: new Set(),
    sources: [],
    restore: () => {
      Object.assign(globalThis, { fetch: realFetch, Worker })
    },
  }
  // Without one the engine reads the lists on the spot.
  Reflect.deleteProperty(globalThis, "Worker")
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input instanceof Request ? input.url : input)
    const [, region, file = ""] = /\/raw-bundles\/([a-z]+)\/android\/(.*)$/.exec(url) ?? []
    if (region === undefined) {
      return realFetch(input, init)
    }
    mirror.requested.push(`${region}/${file}`)
    if (file === "current.json") {
      return Response.json({ catalog: "catalogs/1.json" })
    }
    if (file === "catalogs/1.json") {
      return Response.json(catalog)
    }
    const id = Number(/^master\/characters\/(\d+)\.json$/.exec(file)?.[1])
    return CHARACTER_IDS.includes(id) && !mirror.missing.has(id)
      ? Response.json(characterSlice(id, mirror.sources))
      : new Response("", { status: 404 })
  }) as typeof fetch
  return mirror
}

/** Waits until `ready` holds. */
export async function until(ready: () => boolean): Promise<void> {
  const end = Date.now() + 4_000
  while (!ready()) {
    if (Date.now() > end) {
      throw new Error("the list did not settle")
    }
    await new Promise((resolve) => setTimeout(resolve, 2))
  }
}
