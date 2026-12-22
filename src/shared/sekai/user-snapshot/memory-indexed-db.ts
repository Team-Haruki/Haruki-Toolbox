/**
 * The part of IndexedDB the user data caches use, kept in memory, for unit
 * tests: Bun has none. Requests answer in a later turn and a transaction
 * completes once it has none left, as in a browser.
 */
type StoredRecord = { key: string } & Record<string, unknown>

interface FakeRequest {
  result?: unknown
  onsuccess?: () => void
  onupgradeneeded?: () => void
}

const later = (run: () => void) => void setTimeout(run, 0)

function openTransaction(stores: Map<string, Map<string, StoredRecord>>) {
  let pending = 0
  const transaction: { oncomplete?: () => void; objectStore: (name: string) => unknown } = {
    objectStore: (name) => {
      const records = stores.get(name)
      if (!records) {
        throw new Error(`no object store ${name}`)
      }
      const answer = (request: FakeRequest, result: () => unknown) => {
        pending += 1
        later(() => {
          request.result = result()
          request.onsuccess?.()
          pending -= 1
          later(() => {
            if (pending === 0) {
              transaction.oncomplete?.()
            }
          })
        })
        return request
      }
      return {
        get: (key: string) => answer({}, () => records.get(key)),
        put: (record: StoredRecord) => answer({}, () => void records.set(record.key, structuredClone(record))),
        openCursor: () => {
          const request: FakeRequest = {}
          const keys = [...records.keys()]
          const next = (): unknown => {
            const key = keys.shift()
            return key === undefined ? null : {
              value: records.get(key),
              delete: () => void records.delete(key),
              continue: () => void answer(request, next),
            }
          }
          return answer(request, next)
        },
      }
    },
  }
  return transaction
}

const databases = new Map<string, Map<string, Map<string, StoredRecord>>>()

function open(name: string): FakeRequest {
  const isNew = !databases.has(name)
  const stores = databases.get(name) ?? new Map<string, Map<string, StoredRecord>>()
  databases.set(name, stores)
  const request: FakeRequest = {
    result: {
      objectStoreNames: { contains: (store: string) => stores.has(store) },
      createObjectStore: (store: string) => void stores.set(store, new Map()),
      transaction: () => openTransaction(stores),
    },
  }
  later(() => {
    if (isNew) {
      request.onupgradeneeded?.()
    }
    request.onsuccess?.()
  })
  return request
}

/**
 * One for the whole test process, because a cache stays connected to the
 * database it opened first. Clear the caches before a test, and remove it
 * after the file: other tests expect the caches to fail.
 */
export const memoryIndexedDb = {
  install: () => Object.defineProperty(globalThis, "indexedDB", { configurable: true, value: { open } }),
  remove: () => Reflect.deleteProperty(globalThis, "indexedDB"),
  /** The keys of every record of every database. */
  keys: () => [...databases.values()]
    .flatMap((stores) => [...stores.values()])
    .flatMap((records) => [...records.keys()])
    .sort(),
}
