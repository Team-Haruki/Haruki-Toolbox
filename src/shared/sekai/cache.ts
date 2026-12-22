import type { SekaiRegion } from "@/types"
import type {
  SekaiMasterFileRecord,
  SekaiMusicMetasRecord,
  SekaiRegionCacheMeta,
} from "./types"
import { createIdbConnection, requestToPromise } from "@/lib/idb"
import { normalizeSekaiMasterFileName } from "./data-sources"
import { buildMasterExtracts, extractNamePrefix, isExtractName, mainExtract, type MasterExtract } from "./master-extracts"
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

const tableReads = new Map<string, Promise<unknown>>()

/** A whole table for the readers that need it at the same moment: once, for the biggest take long. */
function readTableForExtracts(region: SekaiRegion, file: string, version: string): Promise<unknown> {
  const key = makeSekaiMasterFileKey(region, version, file)
  const read = tableReads.get(key) ?? readSekaiMasterFile(region, file, version).finally(() => tableReads.delete(key))
  tableReads.set(key, read)
  return read
}

/**
 * One extract of a table (see `master-extracts`), empty when the table has no
 * such rows, null when the table is not stored. A table stored before its
 * extracts existed is read as a whole until the update worker has made them
 * (`storeMissingMasterExtracts`): that is no work for a page.
 */
export async function readSekaiMasterExtract(
  region: SekaiRegion,
  extract: MasterExtract,
  version: string,
): Promise<unknown> {
  const stored = await readSekaiMasterFile(region, extract.name, version)
  if (stored != null) {
    return stored
  }
  const table = await readTableForExtracts(region, extract.file, version)
  if (!Array.isArray(table)) {
    return table == null ? null : []
  }
  const rows = extract.make(table)
  if (rows.length === 0) {
    // Nobody else will store this one, and the next visit would read the whole table for it again.
    putMasterRecords(region, version, { [extract.name]: rows }).catch(() => undefined)
  }
  return rows
}

/** Makes the extracts of stored tables that have none yet: they were stored before extracts existed. */
export async function storeMissingMasterExtracts(region: SekaiRegion, version: string, names: readonly string[]): Promise<void> {
  // One at a time: the biggest tables are tens of megabytes in memory.
  for (const name of names) {
    const extract = mainExtract(name)
    if (!extract || (await readStoreKeys(MASTER_FILES_STORE, makeSekaiMasterFileKey(region, version, extract.name))).length > 0) {
      continue
    }
    const table = await readSekaiMasterFile(region, name, version)
    if (table != null) {
      await putMasterRecords(region, version, buildMasterExtracts(name, table))
    }
  }
}

/** Stores tables with their extracts. */
export async function writeSekaiMasterFiles(
  region: SekaiRegion,
  version: string,
  files: Record<string, unknown>,
): Promise<void> {
  const records: Record<string, unknown> = {}
  for (const [name, data] of Object.entries(files)) {
    const fileName = normalizeSekaiMasterFileName(name)
    records[fileName] = data
    Object.assign(records, buildMasterExtracts(fileName, data))
  }
  await putMasterRecords(region, version, records)
}

async function putMasterRecords(region: SekaiRegion, version: string, records: Record<string, unknown>): Promise<void> {
  const updatedAt = Date.now()
  await database.run(MASTER_FILES_STORE, "readwrite", (transaction) => {
    const store = transaction.objectStore(MASTER_FILES_STORE)
    for (const [name, data] of Object.entries(records)) {
      store.put({
        key: makeSekaiMasterFileKey(region, version, name),
        region,
        version,
        name,
        data,
        updatedAt,
      } satisfies SekaiMasterFileRecord)
    }
  })
}

/** The files stored for a version, whether or not a region's metadata lists them. */
export async function readStoredMasterFileNames(region: SekaiRegion, version: string): Promise<string[]> {
  const prefix = masterVersionKeyPrefix(region, version)
  return (await readStoreKeys(MASTER_FILES_STORE, prefix))
    .map((key) => key.slice(prefix.length))
    .filter((name) => !isExtractName(name))
}

/** Copies files of one stored version to another, with their extracts (made now if there are none); returns the names it found. */
export async function copySekaiMasterFiles(
  region: SekaiRegion,
  from: string,
  to: string,
  names: readonly string[],
): Promise<string[]> {
  const copied: string[] = []
  // One at a time: the biggest tables are tens of megabytes in memory.
  for (const name of names) {
    if (await copyMasterRecord(region, from, to, name)) {
      copied.push(name)
    }
    const prefix = masterVersionKeyPrefix(region, from)
    for (const key of await readStoreKeys(MASTER_FILES_STORE, `${prefix}${extractNamePrefix(name)}`)) {
      await copyMasterRecord(region, from, to, key.slice(prefix.length))
    }
    await storeMissingMasterExtracts(region, to, [name])
  }
  return copied
}

async function copyMasterRecord(region: SekaiRegion, from: string, to: string, name: string): Promise<boolean> {
  return database.run(MASTER_FILES_STORE, "readwrite", async (transaction) => {
    const store = transaction.objectStore(MASTER_FILES_STORE)
    const record = await requestToPromise<SekaiMasterFileRecord | undefined>(
      store.get(makeSekaiMasterFileKey(region, from, name)),
    )
    if (record) {
      store.put({ ...record, key: makeSekaiMasterFileKey(region, to, name), version: to })
    }
    return record !== undefined
  })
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
