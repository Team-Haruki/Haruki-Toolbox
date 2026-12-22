/** One IndexedDB database. Every call opens the connection when there is none. */
export type IdbConnection = {
  open: () => Promise<IDBDatabase>
  /** Runs `work` in one transaction and resolves with its result once that transaction is complete. */
  run: <T>(
    stores: string | readonly string[],
    mode: IDBTransactionMode,
    work: (transaction: IDBTransaction) => T | Promise<T>,
  ) => Promise<T>
  read: <T>(store: string, key: IDBValidKey) => Promise<T | undefined>
  write: (store: string, record: unknown) => Promise<void>
}

/**
 * The connection is kept, but never a broken one: after a failed open, a
 * connection the browser dropped or an upgrade in another tab, the next call
 * opens again. An upgrade elsewhere is not held up: the connection closes.
 */
export function createIdbConnection({ name, version, upgrade }: {
  name: string
  version: number
  upgrade: (transaction: IDBTransaction) => void
}): IdbConnection {
  let current: Promise<IDBDatabase> | null = null
  /** Another tab's older connection holds the open up; it goes on by itself once that tab lets go. */
  let blocked = false

  function connect(): Promise<IDBDatabase> {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(name, version)
      request.onupgradeneeded = () => {
        if (request.transaction) {
          upgrade(request.transaction)
        }
      }
      request.onblocked = () => {
        blocked = true
        reject(blockedError(name))
      }
      request.onerror = () => {
        blocked = false
        reject(request.error ?? new Error(`Failed to open ${name}`))
      }
      request.onsuccess = () => {
        const db = request.result
        const opened = Promise.resolve(db)
        const forget = () => {
          if (current === opened) {
            current = null
          }
        }
        db.onclose = forget
        db.onversionchange = () => {
          db.close()
          forget()
        }
        blocked = false
        current = opened
        resolve(db)
      }
    })
  }

  function open(): Promise<IDBDatabase> {
    if (typeof indexedDB === "undefined") {
      return Promise.reject(new Error("IndexedDB is unavailable"))
    }
    if (blocked) {
      return Promise.reject(blockedError(name))
    }
    if (!current) {
      const pending = connect()
      current = pending
      pending.catch(() => {
        if (current === pending) {
          current = null
        }
      })
    }
    return current
  }

  async function begin(stores: string | readonly string[], mode: IDBTransactionMode): Promise<IDBTransaction> {
    const names = typeof stores === "string" ? stores : [...stores]
    const db = await open()
    try {
      return db.transaction(names, mode)
    } catch (error) {
      if (!(error instanceof DOMException && error.name === "InvalidStateError")) {
        throw error
      }
      // The connection was closed under us, which not every browser reports.
      current = null
      return (await open()).transaction(names, mode)
    }
  }

  const run: IdbConnection["run"] = async (stores, mode, work) => {
    const transaction = await begin(stores, mode)
    const completed = new Promise<void>((resolve, reject) => {
      transaction.oncomplete = () => resolve()
      transaction.onabort = () => reject(transaction.error ?? new Error(`A transaction on ${name} was aborted`))
    })
    try {
      const [result] = await Promise.all([work(transaction), completed])
      return result
    } catch (error) {
      completed.catch(() => undefined)
      abortQuietly(transaction)
      throw error
    }
  }

  return {
    open,
    run,
    read: <T>(store: string, key: IDBValidKey) =>
      run(store, "readonly", (transaction) => requestToPromise<T | undefined>(transaction.objectStore(store).get(key))),
    write: (store, record) => run(store, "readwrite", (transaction) => {
      transaction.objectStore(store).put(record)
    }),
  }
}

export function requestToPromise<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error ?? new Error("IndexedDB request failed"))
  })
}

/** Visits every record of a store in key order. */
export function forEachRecord(
  store: IDBObjectStore,
  visit: (value: unknown, cursor: IDBCursorWithValue) => void,
): Promise<void> {
  return new Promise((resolve, reject) => {
    const request = store.openCursor()
    request.onerror = () => reject(request.error ?? new Error("IndexedDB cursor failed"))
    request.onsuccess = () => {
      const cursor = request.result
      if (!cursor) {
        resolve()
        return
      }
      visit(cursor.value, cursor)
      cursor.continue()
    }
  })
}

function blockedError(name: string): Error {
  return new Error(`${name} is held open by another tab with an older version`)
}

function abortQuietly(transaction: IDBTransaction) {
  try {
    transaction.abort()
  } catch {
    // It had already ended.
  }
}
