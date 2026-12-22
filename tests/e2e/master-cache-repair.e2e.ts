import { expect, test } from "@playwright/test"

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
