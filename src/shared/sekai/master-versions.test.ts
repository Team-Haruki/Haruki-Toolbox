import { afterAll, beforeEach, describe, expect, setSystemTime, spyOn, test } from "bun:test"
import { IDBFactory, IDBKeyRange, IDBObjectStore } from "fake-indexeddb"
import type { SekaiDataWorkerEvent, SekaiDataWorkerRequest } from "./worker-protocol"

// The update worker on a real (in-memory) IndexedDB: which master versions
// are stored after an update, and what had to be downloaded for it.

type Held = { name: string; mode: LockMode }
let held: Held[] = []

/** Web Locks as far as they are used here: shared, and exclusive only when free. */
const locks = {
  request: async (name: string, options: LockOptions, callback: (lock: Lock | null) => Promise<unknown>) => {
    const mode = options.mode ?? "exclusive"
    if (held.some((lock) => lock.name === name && (mode === "exclusive" || lock.mode === "exclusive"))) {
      return callback(null)
    }
    const lock = { name, mode }
    held.push(lock)
    try {
      return await callback(lock)
    } finally {
      held = held.filter((other) => other !== lock)
    }
  },
}

let manifest: { contentHash?: string; dataVersion: string; files: { name: string; sha256: string }[] }
let blobs: Record<string, unknown>
let downloads: string[]
let manifestRequests = 0
/** Set by a test that wants to look at requests while their downloads are on the way. */
let downloadGate: Promise<void> = Promise.resolve()
let gatedHash = ""
const waiting = new Map<string, (event: SekaiDataWorkerEvent) => void>()

const before = {
  indexedDB: globalThis.indexedDB,
  IDBKeyRange: globalThis.IDBKeyRange,
  fetch: globalThis.fetch,
  postMessage: globalThis.postMessage,
  onmessage: globalThis.onmessage,
  locks: Object.getOwnPropertyDescriptor(navigator, "locks"),
}
Object.defineProperty(navigator, "locks", { value: locks, configurable: true })
Object.assign(globalThis, {
  indexedDB: new IDBFactory(),
  IDBKeyRange,
  postMessage: (event: SekaiDataWorkerEvent) => {
    if (event.type === "done" || event.type === "error") {
      waiting.get(event.requestId)?.(event)
    }
  },
  fetch: async (url: string) => {
    if (url.includes("/current")) {
      manifestRequests += 1
      return Response.json(manifest)
    }
    const hash = url.slice(url.lastIndexOf("/") + 1)
    downloads.push(manifest.files.find((file) => file.sha256 === hash)?.name.replace(".json", "") ?? url)
    if (hash === gatedHash) {
      await downloadGate
    }
    return hash in blobs ? Response.json(blobs[hash]) : new Response(null, { status: 404 })
  },
})
await import("./update-worker")
const cache = await import("./cache")
const { CARDS_SLIM, GACHAS_SLIM, gachaRowsExtract } = await import("./master-extracts")
const { holdMasterVersion } = await import("./master-version-lock")
const { markMasterVersionInUse } = await import("./master-version-in-use")
const handleRequest = globalThis.onmessage as unknown as (event: { data: SekaiDataWorkerRequest }) => void

afterAll(() => {
  setSystemTime()
  if (before.locks) {
    Object.defineProperty(navigator, "locks", before.locks)
  } else {
    Reflect.deleteProperty(navigator, "locks")
  }
  Object.assign(globalThis, {
    indexedDB: before.indexedDB,
    IDBKeyRange: before.IDBKeyRange,
    fetch: before.fetch,
    postMessage: before.postMessage,
    onmessage: before.onmessage,
  })
})

const hashOf = (letter: string) => letter.repeat(64)

/** Publishes a version; `files` maps a file to the letter that stands for its content. */
function publish(version: string, files: Record<string, string>) {
  // Later than the worker goes on using a manifest it has.
  setSystemTime(Date.now() + 2 * 60_000)
  manifest = {
    dataVersion: version,
    contentHash: version,
    files: Object.entries(files).map(([name, letter]) => ({ name: `${name}.json`, sha256: hashOf(letter) })),
  }
  for (const [name, letter] of Object.entries(files)) {
    blobs[hashOf(letter)] = [{ id: 1, name, content: letter }]
  }
}

let requests = 0

async function ensure(files: string[], options: { force?: boolean } = {}) {
  requests += 1
  const requestId = `request-${requests}`
  const answer = await new Promise<SekaiDataWorkerEvent>((resolve) => {
    waiting.set(requestId, resolve)
    handleRequest({ data: { type: "ensure-region", requestId, region: "jp", files, musicMetas: false, ...options } })
  })
  // Housekeeping follows the answer.
  await Bun.sleep(20)
  return answer
}

async function storedVersions(): Promise<Record<string, string[]>> {
  const versions: Record<string, string[]> = {}
  for (const version of ["v0", "v1", "v2", "v3"]) {
    const names = await cache.readStoredMasterFileNames("jp", version)
    if (names.length > 0) {
      versions[version] = names.sort((a, b) => a.localeCompare(b))
    }
  }
  return versions
}

beforeEach(async () => {
  await cache.clearSekaiRegionCache("jp")
  held = []
  blobs = {}
  downloads = []
  gatedHash = ""
  publish("v1", { cards: "a", events: "b", gachas: "c" })
  await ensure(["cards", "events", "gachas"])
  downloads = []
})

describe("a new master version", () => {
  test("downloads only what changed and takes the rest over", async () => {
    publish("v2", { cards: "a", events: "d", gachas: "c" })
    const answer = await ensure(["cards", "events"])

    expect(answer).toMatchObject({ type: "done", cacheHit: false, fetchVersion: "v2" })
    expect(downloads).toEqual(["events"])
    expect(await cache.readSekaiMasterFiles("jp", ["cards", "events", "gachas"])).toEqual({
      cards: [{ id: 1, name: "cards", content: "a" }],
      events: [{ id: 1, name: "events", content: "d" }],
      gachas: [{ id: 1, name: "gachas", content: "c" }],
    })
    // Gachas were not asked for, but another page of the former version uses them.
    expect(await ensure(["gachas"])).toMatchObject({ cacheHit: true })
    expect(downloads).toEqual(["events"])
  })

  test("replaces the former one, which is deleted once nobody reads it", async () => {
    const release = await holdMasterVersion("jp", "v1")
    publish("v2", { cards: "a", events: "d", gachas: "c" })
    await ensure(["cards", "events", "gachas"])
    await cache.deleteSupersededMasterVersions()
    expect(Object.keys(await storedVersions())).toEqual(["v1", "v2"])
    expect(await cache.readSekaiMasterFile<unknown[]>("jp", "events", "v1")).toHaveLength(1)

    release()
    await Bun.sleep(0)
    await cache.deleteSupersededMasterVersions()
    expect(await storedVersions()).toEqual({ v2: ["cards", "events", "gachas"] })
  })

  test("is written after the versions before the former one are gone", async () => {
    await cache.writeSekaiMasterFiles("jp", "v0", { cards: [{ id: 1 }] })
    publish("v2", { cards: "a", events: "d", gachas: "c" })
    const { put, delete: remove } = IDBObjectStore.prototype
    const steps: string[] = []
    IDBObjectStore.prototype.put = function (this: IDBObjectStore, value: { version?: string }, key?: IDBValidKey) {
      if (value.version) {
        steps.push(`write ${value.version}`)
      }
      return put.call(this, value, key)
    }
    IDBObjectStore.prototype.delete = function (this: IDBObjectStore, query: IDBKeyRange) {
      steps.push(`delete ${query.lower}`)
      return remove.call(this, query)
    }
    try {
      await ensure(["cards", "events"])
    } finally {
      Object.assign(IDBObjectStore.prototype, { put, delete: remove })
    }
    expect(steps.slice(0, 2)).toEqual(["delete master:jp:v0:", "write v2"])
  })

  test("sees the former one deleted when this tab lets go of it, without another update", async () => {
    const startTimer = globalThis.setTimeout
    let letGo: (() => void) | null = null
    const timers = spyOn(globalThis, "setTimeout").mockImplementation(((task: () => void, delay?: number) => {
      if ((delay ?? 0) < 60_000) {
        return startTimer(task, delay)
      }
      letGo = task
      return 0
    }) as unknown as typeof setTimeout)
    try {
      await markMasterVersionInUse("jp", "v1")
      publish("v2", { cards: "a", events: "d", gachas: "c" })
      await ensure(["cards", "events", "gachas"])
      await markMasterVersionInUse("jp", "v2")
      await cache.deleteSupersededMasterVersions()
      expect(Object.keys(await storedVersions())).toEqual(["v1", "v2"])

      letGo!()
      await Bun.sleep(20)
      expect(Object.keys(await storedVersions())).toEqual(["v2"])
      await markMasterVersionInUse("jp", null)
    } finally {
      timers.mockRestore()
    }
  })

  test("that cannot be downloaded leaves the former one in place", async () => {
    publish("v2", { cards: "a", events: "d", gachas: "c" })
    delete blobs[hashOf("d")]
    expect(await ensure(["cards", "events"])).toMatchObject({ type: "error", stage: "master" })
    await cache.deleteSupersededMasterVersions()
    expect((await cache.readSekaiRegionCacheMeta("jp"))?.master?.fetchVersion).toBe("v1")
    expect((await storedVersions()).v1).toEqual(["cards", "events", "gachas"])
  })

  test("in a shape that is not a list leaves the former one in place", async () => {
    publish("v2", { cards: "a", events: "d", gachas: "c" })
    blobs[hashOf("d")] = { data: [{ id: 1 }] }
    const answer = await ensure(["cards", "events"])
    expect(answer).toMatchObject({ type: "error", stage: "master" })
    expect(answer).toHaveProperty("message", expect.stringContaining("events is not a list"))
    expect((await cache.readSekaiRegionCacheMeta("jp"))?.master?.fetchVersion).toBe("v1")
    expect(await cache.readSekaiMasterFile<unknown[]>("jp", "events", "v1")).toHaveLength(1)
  })

  test("is not mistaken for a leftover while another tab writes it", async () => {
    const release = await holdMasterVersion("jp", "v2")
    await cache.writeSekaiMasterFiles("jp", "v2", { events: [{ id: 2 }] })
    await cache.deleteSupersededMasterVersions()
    expect(Object.keys(await storedVersions())).toEqual(["v1", "v2"])
    release()
  })
})

describe("extracts", () => {
  test("are stored with their table and go along to the next version", async () => {
    expect(await cache.readSekaiMasterExtract("jp", GACHAS_SLIM, "v1")).toEqual([{ id: 1, name: "gachas", content: "c" }])
    publish("v2", { cards: "a", events: "d", gachas: "c" })
    await ensure(["events", "gachas"])
    const read = spyOn(IDBObjectStore.prototype, "get")
    expect(await cache.readSekaiMasterExtract("jp", GACHAS_SLIM, "v2")).toHaveLength(1)
    // The table itself was not read for it.
    expect(read.mock.calls.map(([key]) => String(key))).toEqual(["master:jp:v2:gachas__slim"])
    read.mockRestore()
  })

  /** What a build before the extracts left behind. */
  async function forgetExtracts(version: string, table: string) {
    const database = indexedDB.open("haruki-sekai-data")
    await new Promise<void>((resolve) => {
      database.onsuccess = () => {
        const transaction = database.result.transaction("masterFiles", "readwrite")
        transaction.objectStore("masterFiles")
          .delete(IDBKeyRange.bound(`master:jp:${version}:${table}__`, `master:jp:${version}:${table}__\uffff`))
        transaction.oncomplete = () => resolve()
      }
    })
  }

  /** The records read and written while `work` runs. */
  async function watchRecords(work: () => Promise<unknown>) {
    const read = spyOn(IDBObjectStore.prototype, "get")
    const written = spyOn(IDBObjectStore.prototype, "put")
    await work()
    await Bun.sleep(5)
    const names = {
      read: read.mock.calls.map(([key]) => String(key).split(":").at(-1)),
      written: written.mock.calls.flatMap(([record]) => (record as { name?: string }).name ?? []),
    }
    read.mockRestore()
    written.mockRestore()
    return names
  }

  test("are left to the worker by a page that finds a table without them", async () => {
    await forgetExtracts("v1", "gachas")
    const { get } = IDBObjectStore.prototype
    // The real table is tens of megabytes: reading it takes longer than looking for an extract.
    IDBObjectStore.prototype.get = function (this: IDBObjectStore, key: IDBValidKey) {
      const request = get.call(this, key)
      return String(key).endsWith(":gachas")
        ? {
            get result(): unknown { return request.result },
            set onsuccess(listener: () => void) { request.onsuccess = () => setTimeout(listener, 20) },
          } as unknown as IDBRequest
        : request
    }
    let found: unknown[] = []
    const { read, written } = await watchRecords(async () => {
      found = await Promise.all([GACHAS_SLIM, gachaRowsExtract(1)].map((extract) => cache.readSekaiMasterExtract("jp", extract, "v1")))
    }).finally(() => {
      IDBObjectStore.prototype.get = get
    })
    expect(found).toEqual([[{ id: 1, name: "gachas", content: "c" }], [{ id: 1, name: "gachas", content: "c" }]])
    // Both readers share the one table, and none of them stores anything.
    expect(read.filter((name) => name === "gachas")).toHaveLength(1)
    expect(written).toEqual([])

    // The version check of every visit makes them, though the page asks only for what it does not have.
    expect(await ensure(["events"])).toMatchObject({ type: "done", cacheHit: true })
    const next = await watchRecords(() => cache.readSekaiMasterExtract("jp", gachaRowsExtract(1), "v1"))
    expect(next.read).toEqual(["gachas__rows-0"])
    expect((await watchRecords(() => ensure(["events"]))).read).not.toContain("gachas")
  })

  test("are made for a table that comes along from a version without them", async () => {
    await forgetExtracts("v1", "gachas")
    publish("v2", { cards: "a", events: "d", gachas: "c" })
    await ensure(["events"])
    expect((await watchRecords(() => cache.readSekaiMasterExtract("jp", GACHAS_SLIM, "v2"))).read).toEqual(["gachas__slim"])
  })

  test("of a gacha the table does not have are looked for in it once", async () => {
    const missing = gachaRowsExtract(999)
    expect(await cache.readSekaiMasterExtract("jp", missing, "v1")).toEqual([])
    await Bun.sleep(5)
    const again = await watchRecords(async () => expect(await cache.readSekaiMasterExtract("jp", missing, "v1")).toEqual([]))
    expect(again.read).toEqual([missing.name])
    expect(await cache.readSekaiMasterExtract("jp", CARDS_SLIM, "v0")).toBeNull()
  })
})

describe("deleteSupersededMasterVersions", () => {
  test("clears the versions that piled up before it existed", async () => {
    await cache.writeSekaiMasterFiles("jp", "v0", { cards: [{ id: 1 }], cards__lite: [{ id: 1 }] })
    await cache.writeSekaiMasterFiles("jp", "v3", { cards: [{ id: 1 }] })
    await cache.deleteSupersededMasterVersions()
    expect(await storedVersions()).toEqual({ v1: ["cards", "events", "gachas"] })
  })

  test("keeps the only copy: no metadata, or nothing stored of the version it names", async () => {
    await cache.writeSekaiMasterFiles("en", "v0", { cards: [{ id: 1 }] })
    await cache.updateSekaiRegionCacheMeta("jp", (stored) => ({
      ...stored!,
      master: { ...stored!.master!, fetchVersion: "v2" },
    }))
    await cache.deleteSupersededMasterVersions()
    expect(await storedVersions()).toEqual({ v1: ["cards", "events", "gachas"] })
    expect(await cache.readStoredMasterFileNames("en", "v0")).toEqual(["cards"])
    await cache.clearSekaiRegionCache("en")
  })

  test("deletes nothing in a browser that cannot say who reads a version", async () => {
    Object.defineProperty(navigator, "locks", { value: undefined, configurable: true })
    try {
      await cache.writeSekaiMasterFiles("jp", "v0", { cards: [{ id: 1 }] })
      await cache.deleteSupersededMasterVersions()
      expect(Object.keys(await storedVersions())).toEqual(["v0", "v1"])
    } finally {
      Object.defineProperty(navigator, "locks", { value: locks, configurable: true })
    }
  })
})

for (const [name, origin] of [["cards", "taken over"], ["events", "downloaded"]]) {
  test(`a storage too full for a file that is ${origin} makes room from old versions and tries once more`, async () => {
    await cache.writeSekaiMasterFiles("jp", "v0", { cards: [{ id: 1 }] })
    const release = await holdMasterVersion("jp", "v0")
    publish("v2", { cards: "a", events: "d", gachas: "c" })
    const put = IDBObjectStore.prototype.put
    let refusals = 0
    IDBObjectStore.prototype.put = function (this: IDBObjectStore, value: { version?: string; name?: string }, key?: IDBValidKey) {
      if (value.version === "v2" && value.name === name && refusals === 0) {
        refusals += 1
        // The tab that read it is gone by now.
        release()
        throw new DOMException("full", "QuotaExceededError")
      }
      return put.call(this, value, key)
    }
    try {
      expect(await ensure(["cards", "events"])).toMatchObject({ type: "done", fetchVersion: "v2" })
    } finally {
      IDBObjectStore.prototype.put = put
    }
    expect(refusals).toBe(1)
    expect(downloads).toEqual(["events"])
    expect((await storedVersions()).v0).toBeUndefined()
  })
}

test("two updates at once list the files of both", async () => {
  publish("v2", { cards: "e", events: "d", gachas: "c" })
  await Promise.all([ensure(["cards"]), ensure(["events"])])
  expect((await cache.readSekaiRegionCacheMeta("jp"))?.master?.files.sort()).toEqual(["cards", "events", "gachas"])
})

describe("requests of one page", () => {
  test("ask for the manifest once; a forced one asks again", async () => {
    publish("v2", { cards: "e", events: "d", gachas: "f" })
    manifestRequests = 0
    await Promise.all([ensure(["cards"]), ensure(["events"])])
    await ensure(["gachas"])
    expect(manifestRequests).toBe(1)
    await ensure(["events"], { force: true })
    expect(manifestRequests).toBe(2)
  })

  test("share one new manifest when a retry forces them all at once", async () => {
    publish("v2", { cards: "e", events: "d", gachas: "f" })
    await ensure(["cards"])
    manifestRequests = 0
    await Promise.all([ensure(["cards"], { force: true }), ensure(["events"], { force: true }), ensure(["gachas"], { force: true })])
    expect(manifestRequests).toBe(1)
    await ensure(["cards"], { force: true })
    expect(manifestRequests).toBe(2)
  })

  test("find the manifest there when the start-up asked for it ahead", async () => {
    publish("v2", { cards: "e", events: "d", gachas: "f" })
    manifestRequests = 0
    handleRequest({ data: { type: "prepare-region", requestId: "ahead", region: "jp" } })
    expect(await ensure(["cards"])).toMatchObject({ type: "done" })
    expect(manifestRequests).toBe(1)
  })

  test("do not wait for each other's downloads", async () => {
    publish("v2", { cards: "e", events: "d", gachas: "c" })
    let open: () => void = () => {}
    downloadGate = new Promise((resolve) => {
      open = resolve
    })
    gatedHash = hashOf("e")
    const cards = ensure(["cards"])
    expect(await ensure(["events"])).toMatchObject({ type: "done", files: expect.arrayContaining(["events"]) })
    expect((await cache.readSekaiRegionCacheMeta("jp"))?.master?.files).not.toContain("cards")
    open()
    expect(await cards).toMatchObject({ type: "done", files: expect.arrayContaining(["cards", "events"]) })
  })
})
