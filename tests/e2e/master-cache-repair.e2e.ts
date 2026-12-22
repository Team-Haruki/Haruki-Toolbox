import { expect, test, type Page } from "@playwright/test"

// Browsers may drop single IndexedDB records and leave the metadata that
// lists them. The worker used to report a cache hit for such a file for as
// long as the master version stayed the same, so every page stayed empty.
test("a master file whose cached record is gone is downloaded again", async ({ page, context }) => {
  const digests = { events: "a".repeat(64), gameCharacters: "b".repeat(64) }
  const contents = { events: [{ id: 1, name: "Event" }], gameCharacters: [{ id: 21, givenName: "Miku" }] }
  const downloads: string[] = []
  await context.route("**/cache-repair-probe", (route) => route.fulfill({ contentType: "text/html", body: "<!doctype html><title>Cache probe</title>" }))
  await context.route("https://sekai-api-cdn.haruki.seiunx.com/**", (route) => {
    const path = new URL(route.request().url()).pathname
    const name = (Object.keys(digests) as (keyof typeof digests)[]).find((key) => path.endsWith(`/${digests[key]}`))
    if (name) {
      downloads.push(name)
    } else if (!path.endsWith("/current")) {
      return route.abort()
    }
    const body = name
      ? contents[name]
      : { dataVersion: "1", contentHash: "cache-repair", files: Object.entries(digests).map(([key, sha256]) => ({ name: `${key}.json`, sha256 })) }
    return route.fulfill({ contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(body) })
  })
  await page.goto("/cache-repair-probe")

  const result = await page.evaluate(async () => {
    const worker = new Worker("/src/shared/sekai/update-worker.ts", { type: "module" })
    const ensure = (requestId: string) => new Promise<{ cacheHit: boolean; files: string[] }>((resolve, reject) => {
      worker.onerror = (event) => reject(new Error(event.message))
      worker.onmessage = ({ data }) => {
        if (data.type === "done") resolve(data)
        if (data.type === "error") reject(new Error(data.message))
      }
      worker.postMessage({ type: "ensure-region", requestId, region: "jp", files: ["events", "gameCharacters"], musicMetas: false })
    })
    const modulePath = "/src/shared/sekai/cache.ts"
    const cache = await import(modulePath)

    await ensure("first")
    const version = (await cache.readSekaiRegionCacheMeta("jp")).master.fetchVersion
    await new Promise<void>((resolve, reject) => {
      const open = indexedDB.open("haruki-sekai-data")
      open.onerror = () => reject(open.error)
      open.onsuccess = () => {
        const transaction = open.result.transaction("masterFiles", "readwrite")
        transaction.objectStore("masterFiles").delete(cache.makeSekaiMasterFileKey("jp", version, "events"))
        transaction.oncomplete = () => {
          open.result.close()
          resolve()
        }
        transaction.onerror = () => reject(transaction.error)
      }
    })
    const listedAfterLoss = (await cache.readSekaiRegionCacheMeta("jp")).master.files
    const second = await ensure("second")
    const third = await ensure("third")
    worker.terminate()
    return {
      listedAfterLoss,
      hits: [second.cacheHit, third.cacheHit],
      files: [...second.files].sort(),
      data: await cache.readSekaiMasterFiles("jp", ["events", "gameCharacters"]),
    }
  })

  expect(result.listedAfterLoss).toEqual(["gameCharacters"])
  expect(result.hits).toEqual([false, true])
  expect(result.files).toEqual(["events", "gameCharacters"])
  expect(result.data).toEqual(contents)
  // Only the lost file, not the whole set.
  expect(downloads.sort()).toEqual(["events", "events", "gameCharacters"])
})

// Real Web Locks and IndexedDB: the unit tests stand in for both.
test("an old master version is deleted once the last tab reading it is gone", async ({ page: reader, context }) => {
  await context.route("**/cache-version-probe", (route) => route.fulfill({ contentType: "text/html", body: "<!doctype html><title>Cache probe</title>" }))
  const updater = await context.newPage()
  await Promise.all([reader, updater].map((page) => page.goto("/cache-version-probe")))
  const versionsAfterCleanUp = async () => {
    await cleanUp(updater)
    return storedVersions(updater)
  }

  await storeVersion(reader, "v0")
  await storeVersion(reader, "v1")
  await markInUse(reader, "v1")
  await storeVersion(updater, "v2")
  expect(await versionsAfterCleanUp()).toEqual([0, 1, 1])

  await reader.close()
  await expect.poll(versionsAfterCleanUp).toEqual([0, 0, 1])
})

test("a tab that stays open deletes the version it moved on from", async ({ page }) => {
  await page.route("**/cache-version-probe", (route) => route.fulfill({ contentType: "text/html", body: "<!doctype html><title>Cache probe</title>" }))
  await page.clock.install()
  await page.goto("/cache-version-probe")
  await storeVersion(page, "v1")
  await markInUse(page, "v1")
  await storeVersion(page, "v2")
  await markInUse(page, "v2")
  await cleanUp(page)
  expect(await storedVersions(page)).toEqual([0, 1, 1])

  await page.clock.fastForward("10:00")
  await expect.poll(() => storedVersions(page)).toEqual([0, 0, 1])
})

function storeVersion(page: Page, version: string) {
  return page.evaluate(async (stored) => {
    const modulePath = "/src/shared/sekai/cache.ts"
    const cache = await import(modulePath)
    await cache.writeSekaiMasterFiles("jp", stored, { events: [{ id: 1, version: stored }] })
    await cache.updateSekaiRegionCacheMeta("jp", () => ({
      region: "jp",
      master: { repo: "", dataVersion: stored, displayVersion: stored, fetchVersion: stored, cdnVersion: null, files: ["events"], updatedAt: 1 },
      musicMetas: null,
    }))
  }, version)
}

function markInUse(page: Page, version: string) {
  return page.evaluate(async (read) => {
    const modulePath = "/src/shared/sekai/master-version-in-use.ts"
    await (await import(modulePath)).markMasterVersionInUse("jp", read)
  }, version)
}

function cleanUp(page: Page) {
  return page.evaluate(async () => {
    const modulePath = "/src/shared/sekai/cache.ts"
    await (await import(modulePath)).deleteSupersededMasterVersions()
  })
}

/** How many files are stored of v0, v1 and v2. */
function storedVersions(page: Page) {
  return page.evaluate(async () => {
    const modulePath = "/src/shared/sekai/cache.ts"
    const cache = await import(modulePath)
    const stored: string[][] = await Promise.all(["v0", "v1", "v2"].map((version) => cache.readStoredMasterFileNames("jp", version)))
    return stored.map((names) => names.length)
  })
}
