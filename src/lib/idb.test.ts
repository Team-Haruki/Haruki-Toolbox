import { afterAll, beforeEach, describe, expect, test } from "bun:test"
import { IDBFactory, IDBKeyRange } from "fake-indexeddb"
import { createIdbConnection } from "./idb"

const before = { indexedDB: globalThis.indexedDB, IDBKeyRange: globalThis.IDBKeyRange }
beforeEach(() => {
  Object.assign(globalThis, { indexedDB: new IDBFactory(), IDBKeyRange })
})
afterAll(() => {
  Object.assign(globalThis, before)
})

function connect(version = 1) {
  return createIdbConnection({
    name: "test",
    version,
    upgrade: ({ db }) => {
      if (!db.objectStoreNames.contains("items")) {
        db.createObjectStore("items", { keyPath: "key" })
      }
    },
  })
}

/** Another tab running code from before connections gave way to an upgrade. */
function openStubbornly(version: number): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("test", version)
    request.onupgradeneeded = () => request.result.createObjectStore("items", { keyPath: "key" })
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

describe("createIdbConnection", () => {
  test("reads back what it wrote, over one connection", async () => {
    const database = connect()
    await database.write("items", { key: "a", value: 1 })
    expect(await database.read<{ key: string; value: number }>("items", "a")).toEqual({ key: "a", value: 1 })
    expect(await database.read("items", "b")).toBeUndefined()
    expect(await database.open()).toBe(await database.open())
  })

  test("a failed open is tried again by the next call", async () => {
    const open = indexedDB.open.bind(indexedDB)
    let failures = 1
    indexedDB.open = (...args) => {
      if (failures > 0) {
        failures -= 1
        throw new DOMException("The operation is insecure", "SecurityError")
      }
      return open(...args)
    }
    const database = connect()
    await expect(database.write("items", { key: "a" })).rejects.toThrow("insecure")
    await database.write("items", { key: "a" })
    expect(await database.read<{ key: string }>("items", "a")).toEqual({ key: "a" })
  })

  test("a connection closed behind its back is replaced", async () => {
    const database = connect()
    await database.write("items", { key: "a" })
    const first = await database.open()
    first.close()
    expect(await database.read<{ key: string }>("items", "a")).toEqual({ key: "a" })
    expect(await database.open()).not.toBe(first)
  })

  test("a connection the browser drops is forgotten", async () => {
    const database = connect()
    const first = await database.open()
    first.onclose?.(new Event("close"))
    expect(await database.open()).not.toBe(first)
  })

  test("an upgrade in another tab is not held up", async () => {
    const older = connect(1)
    await older.write("items", { key: "a" })
    const newer = connect(2)
    expect(await newer.read<{ key: string }>("items", "a")).toEqual({ key: "a" })
    await expect(older.read("items", "a")).rejects.toThrow()
  })

  test("an upgrade another tab blocks fails, and goes on once that tab lets go", async () => {
    const stubborn = await openStubbornly(1)
    const database = connect(2)
    await expect(database.read("items", "a")).rejects.toThrow("held open by another tab")
    await expect(database.read("items", "a")).rejects.toThrow("held open by another tab")

    stubborn.close()
    for (let attempt = 0; attempt < 50; attempt += 1) {
      if (await database.write("items", { key: "a" }).then(() => true, () => false)) {
        break
      }
      await Bun.sleep(5)
    }
    expect(await database.read<{ key: string }>("items", "a")).toEqual({ key: "a" })
  })

  test("work that throws leaves nothing behind", async () => {
    const database = connect()
    const attempt = database.run("items", "readwrite", (transaction) => {
      transaction.objectStore("items").put({ key: "a" })
      throw new Error("changed my mind")
    })
    await expect(attempt).rejects.toThrow("changed my mind")
    expect(await database.read("items", "a")).toBeUndefined()
  })
})

test("without IndexedDB every call fails instead of hanging", async () => {
  Object.assign(globalThis, { indexedDB: undefined })
  await expect(connect().read("items", "a")).rejects.toThrow("IndexedDB is unavailable")
})
