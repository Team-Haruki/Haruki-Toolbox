import type { SekaiRegion } from "@/types"
import type {
  SekaiMasterFileRecord,
  SekaiMusicMetasRecord,
  SekaiRegionCacheMeta,
} from "./types"
import { createIdbConnection, requestToPromise } from "@/lib/idb"
import { normalizeSekaiMasterFileName } from "./data-sources"

const META_STORE = "metadata"
const MASTER_FILES_STORE = "masterFiles"
const MUSIC_METAS_STORE = "musicMetas"

const database = createIdbConnection({
  name: "haruki-sekai-data",
  version: 1,
  upgrade: ({ db }) => {
    for (const storeName of [META_STORE, MASTER_FILES_STORE, MUSIC_METAS_STORE]) {
      if (!db.objectStoreNames.contains(storeName)) {
        db.createObjectStore(storeName, { keyPath: "key" })
      }
    }
  },
})

export function makeSekaiRegionMetaKey(region: SekaiRegion): string {
  return `region:${region}:meta`
}

function masterRegionKeyPrefix(region: SekaiRegion): string {
  return `master:${region}:`
}

function masterVersionKeyPrefix(region: SekaiRegion, version: string): string {
  return `${masterRegionKeyPrefix(region)}${version}:`
}

export function makeSekaiMasterFileKey(region: SekaiRegion, version: string, name: string): string {
  return `${masterVersionKeyPrefix(region, version)}${normalizeSekaiMasterFileName(name)}`
}

export function makeSekaiMusicMetasKey(region: SekaiRegion): string {
  return `music-metas:${region}:current`
}

/**
 * A region's cache metadata, limited to what is really stored. A browser can
 * drop single records and leave the metadata behind; a file listed without
 * its record would count as a cache hit for ever while every reader gets
 * nothing. Left out of the listing, the next check downloads it again.
 */
export async function readSekaiRegionCacheMeta(region: SekaiRegion): Promise<SekaiRegionCacheMeta | null> {
  const meta = await readStoredRegionCacheMeta(region)
  if (!meta) {
    return null
  }

  const [masterKeys, musicMetasKeys] = await Promise.all([
    readStoreKeys(MASTER_FILES_STORE, meta.master ? masterVersionKeyPrefix(region, meta.master.fetchVersion) : null),
    readStoreKeys(MUSIC_METAS_STORE, makeSekaiMusicMetasKey(region)),
  ])
  return omitLostRecords(meta, new Set([...masterKeys, ...musicMetasKeys]))
}

/** `meta` without the files and music metas that have no record under their key any more. */
export function omitLostRecords(meta: SekaiRegionCacheMeta, storedKeys: ReadonlySet<string>): SekaiRegionCacheMeta {
  const { region, master, musicMetas } = meta
  return {
    region,
    master: master && {
      ...master,
      files: master.files.filter((name) => storedKeys.has(makeSekaiMasterFileKey(region, master.fetchVersion, name))),
    },
    musicMetas: storedKeys.has(makeSekaiMusicMetasKey(region)) ? musicMetas : null,
  }
}

async function readStoredRegionCacheMeta(region: SekaiRegion): Promise<SekaiRegionCacheMeta | null> {
  const record = await database.read<{ key: string; value: SekaiRegionCacheMeta }>(
    META_STORE,
    makeSekaiRegionMetaKey(region),
  )
  return record?.value ?? null
}

export async function writeSekaiRegionCacheMeta(meta: SekaiRegionCacheMeta): Promise<void> {
  await database.write(META_STORE, {
    key: makeSekaiRegionMetaKey(meta.region),
    value: meta,
  })
}

export async function readSekaiMasterFile<T = unknown>(
  region: SekaiRegion,
  name: string,
  version?: string,
): Promise<T | null> {
  const fileName = normalizeSekaiMasterFileName(name)
  const activeVersion = version ?? (await readStoredRegionCacheMeta(region))?.master?.fetchVersion
  if (!activeVersion) {
    return null
  }

  const record = await database.read<SekaiMasterFileRecord<T>>(
    MASTER_FILES_STORE,
    makeSekaiMasterFileKey(region, activeVersion, fileName),
  )
  return record?.data ?? null
}

export async function readSekaiMasterFiles(
  region: SekaiRegion,
  names: readonly string[],
  version?: string,
): Promise<Record<string, unknown>> {
  const result: Record<string, unknown> = {}
  const fileVersion = version ?? (await readStoredRegionCacheMeta(region))?.master?.fetchVersion
  if (!fileVersion) {
    return result
  }

  await Promise.all(names.map(async (name) => {
    const fileName = normalizeSekaiMasterFileName(name)
    const data = await readSekaiMasterFile(region, fileName, fileVersion)
    if (data != null) {
      result[fileName] = data
    }
  }))

  return result
}

export async function writeSekaiMasterFiles(
  region: SekaiRegion,
  version: string,
  files: Record<string, unknown>,
): Promise<void> {
  const updatedAt = Date.now()
  await database.run(MASTER_FILES_STORE, "readwrite", (transaction) => {
    const store = transaction.objectStore(MASTER_FILES_STORE)
    for (const [name, data] of Object.entries(files)) {
      const fileName = normalizeSekaiMasterFileName(name)
      store.put({
        key: makeSekaiMasterFileKey(region, version, fileName),
        region,
        version,
        name: fileName,
        data,
        updatedAt,
      } satisfies SekaiMasterFileRecord)
    }
  })
}

export async function readSekaiMusicMetas<T = unknown>(region: SekaiRegion): Promise<T | null> {
  const record = await database.read<SekaiMusicMetasRecord<T>>(
    MUSIC_METAS_STORE,
    makeSekaiMusicMetasKey(region),
  )
  return record?.data ?? null
}

export async function writeSekaiMusicMetas(
  region: SekaiRegion,
  data: unknown,
  url: string,
  pairedMasterDisplayVersion: string | null,
  validators: {
    etag?: string | null
    lastModified?: string | null
    contentLength?: string | null
  } = {},
): Promise<void> {
  await database.write(MUSIC_METAS_STORE, {
    key: makeSekaiMusicMetasKey(region),
    region,
    data,
    url,
    pairedMasterDisplayVersion,
    etag: validators.etag ?? null,
    lastModified: validators.lastModified ?? null,
    contentLength: validators.contentLength ?? null,
    updatedAt: Date.now(),
  } satisfies SekaiMusicMetasRecord)
}

export async function clearSekaiRegionCache(region: SekaiRegion): Promise<void> {
  await database.run([META_STORE, MASTER_FILES_STORE, MUSIC_METAS_STORE], "readwrite", (transaction) => {
    transaction.objectStore(META_STORE).delete(makeSekaiRegionMetaKey(region))
    transaction.objectStore(MUSIC_METAS_STORE).delete(makeSekaiMusicMetasKey(region))
    transaction.objectStore(MASTER_FILES_STORE).delete(keysStartingWith(masterRegionKeyPrefix(region)))
  })
}

/** Keys starting with `prefix`; none for a null prefix. The records themselves are not read. */
async function readStoreKeys(storeName: string, prefix: string | null): Promise<string[]> {
  if (prefix == null) {
    return []
  }
  const keys = await database.run(storeName, "readonly", (transaction) =>
    requestToPromise(transaction.objectStore(storeName).getAllKeys(keysStartingWith(prefix))))
  return keys.map(String)
}

function keysStartingWith(prefix: string): IDBKeyRange {
  return IDBKeyRange.bound(prefix, `${prefix}\uffff`)
}
