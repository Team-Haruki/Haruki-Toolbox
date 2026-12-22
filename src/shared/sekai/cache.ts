import type { SekaiRegion } from "@/types"
import type {
  SekaiMasterFileRecord,
  SekaiMusicMetasRecord,
  SekaiRegionCacheMeta,
} from "./types"
import { createIdbConnection, requestToPromise } from "@/lib/idb"
import { normalizeSekaiMasterFileName } from "./data-sources"
import { withUnreadMasterVersion } from "./master-version-lock"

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

type RegionMetaRecord = { key: string; value: SekaiRegionCacheMeta }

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
  const record = await database.read<RegionMetaRecord>(META_STORE, makeSekaiRegionMetaKey(region))
  return record?.value ?? null
}

/**
 * Replaces a region's metadata with what `next` makes of the stored one, in
 * one transaction: another tab may have added files or moved on meanwhile.
 * Nothing is written when `next` returns null.
 */
export async function updateSekaiRegionCacheMeta<T extends SekaiRegionCacheMeta | null>(
  region: SekaiRegion,
  next: (stored: SekaiRegionCacheMeta | null) => T,
): Promise<T> {
  return database.run(META_STORE, "readwrite", async (transaction) => {
    const store = transaction.objectStore(META_STORE)
    const key = makeSekaiRegionMetaKey(region)
    const value = next((await requestToPromise<RegionMetaRecord | undefined>(store.get(key)))?.value ?? null)
    if (value) {
      store.put({ key, value } satisfies RegionMetaRecord)
    }
    return value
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

/** The files stored for a version, whether or not a region's metadata lists them. */
export async function readStoredMasterFileNames(region: SekaiRegion, version: string): Promise<string[]> {
  const prefix = masterVersionKeyPrefix(region, version)
  return (await readStoreKeys(MASTER_FILES_STORE, prefix)).map((key) => key.slice(prefix.length))
}

/** Copies files of one stored version to another; returns the names it found. */
export async function copySekaiMasterFiles(
  region: SekaiRegion,
  from: string,
  to: string,
  names: readonly string[],
): Promise<string[]> {
  const copied: string[] = []
  // One at a time: the biggest tables are tens of megabytes in memory.
  for (const name of names) {
    await database.run(MASTER_FILES_STORE, "readwrite", async (transaction) => {
      const store = transaction.objectStore(MASTER_FILES_STORE)
      const record = await requestToPromise<SekaiMasterFileRecord | undefined>(
        store.get(makeSekaiMasterFileKey(region, from, name)),
      )
      if (record) {
        store.put({ ...record, key: makeSekaiMasterFileKey(region, to, name), version: to })
        copied.push(name)
      }
    })
  }
  return copied
}

/**
 * Deletes the master versions a region has moved on from. A version stays
 * while a tab reads it, while it is being written, and as long as nothing is
 * stored of the version that should replace it. A failure is only logged: the
 * next call deletes what is left.
 */
export async function deleteSupersededMasterVersions(): Promise<void> {
  try {
    const versions = new Set((await readStoreKeys(MASTER_FILES_STORE, "master:"))
      .map((key) => key.split(":", 3).slice(1).join(":")))
    for (const entry of versions) {
      const [region, version] = entry.split(":") as [SekaiRegion, string]
      if (version === (await readStoredRegionCacheMeta(region))?.master?.fetchVersion) {
        continue
      }
      await withUnreadMasterVersion(region, version, () => deleteSupersededMasterVersion(region, version))
    }
  } catch (error) {
    console.warn("Old master data could not be deleted", error)
  }
}

async function deleteSupersededMasterVersion(region: SekaiRegion, version: string): Promise<void> {
  await database.run([META_STORE, MASTER_FILES_STORE], "readwrite", async (transaction) => {
    const files = transaction.objectStore(MASTER_FILES_STORE)
    const meta = await requestToPromise<RegionMetaRecord | undefined>(
      transaction.objectStore(META_STORE).get(makeSekaiRegionMetaKey(region)),
    )
    const current = meta?.value.master?.fetchVersion
    if (!current || current === version) {
      return
    }
    if (await requestToPromise(files.count(keysStartingWith(masterVersionKeyPrefix(region, current)))) > 0) {
      files.delete(keysStartingWith(masterVersionKeyPrefix(region, version)))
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
