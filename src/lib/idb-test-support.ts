import { IDBFactory, IDBKeyRange, forceCloseDatabase } from "fake-indexeddb"

/**
 * IndexedDB for unit tests: Bun has none. Install it for a test file and
 * remove it afterwards. The caches are shared by all test files of a run and
 * keep their connection, so removing also drops it: the next file, or a test
 * that expects a browser without IndexedDB, does not get this one's records.
 */
let factory: IDBFactory | null = null
let opened: IDBDatabase[] = []
let before: { indexedDB: unknown; IDBKeyRange: unknown } | null = null

export const testIndexedDb = {
  install() {
    before ??= { indexedDB: globalThis.indexedDB, IDBKeyRange: globalThis.IDBKeyRange }
    const databases = new IDBFactory()
    const open = databases.open.bind(databases)
    databases.open = (...args) => {
      const request = open(...args)
      request.addEventListener("success", () => void opened.push(request.result))
      return request
    }
    factory = databases
    Object.assign(globalThis, { indexedDB: databases, IDBKeyRange })
  },
  remove() {
    for (const database of opened) {
      forceCloseDatabase(database as unknown as Parameters<typeof forceCloseDatabase>[0])
    }
    opened = []
    factory = null
    Object.assign(globalThis, before)
    before = null
  },
  /** The keys of every record of every database, as text. */
  async keys(): Promise<string[]> {
    const keys: string[] = []
    for (const { name } of await factory!.databases()) {
      const database = await settled(factory!.open(name!))
      for (const store of database.objectStoreNames) {
        keys.push(...(await settled(database.transaction(store).objectStore(store).getAllKeys())).map(String))
      }
      database.close()
    }
    return keys.sort((a, b) => a.localeCompare(b))
  },
}

function settled<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error ?? new Error("The database request failed"))
  })
}
