import { describe, expect, test } from "bun:test"

type HeaderRule = { source: string, headers: { key: string, value: string }[] }

async function readRules(file: "edgeone.json" | "vercel.json"): Promise<HeaderRule[]> {
  const { headers } = await Bun.file(new URL(`../${file}`, import.meta.url)).json() as { headers: HeaderRule[] }
  return headers
}

const edgeone = await readRules("edgeone.json")
const vercel = await readRules("vercel.json")

function headersOf(rule: HeaderRule | undefined) {
  return Object.fromEntries((rule?.headers ?? []).map(({ key, value }) => [key, value]))
}

describe("response headers of the hosts", () => {
  test("are the same on both", () => {
    // The two write "every path" differently.
    expect(edgeone.map((rule) => ({ ...rule, source: rule.source.replace("/*", "/(.*)") }))).toEqual(vercel)
  })

  test("keep every page out of frames", () => {
    const everywhere = headersOf(edgeone.find((rule) => rule.source === "/*"))
    expect(everywhere["Content-Security-Policy"]).toBe("frame-ancestors 'none'; base-uri 'self'; object-src 'none'")
    expect(everywhere["X-Frame-Options"]).toBe("DENY")
    expect(everywhere["X-Content-Type-Options"]).toBe("nosniff")
    expect(everywhere["Strict-Transport-Security"]).toMatch(/^max-age=\d+$/)
  })

  test("never name a header twice for one path: which rule would win is not documented", () => {
    const [everywhere, ...others] = edgeone
    expect(everywhere.source).toBe("/*")
    const sharedKeys = new Set(Object.keys(headersOf(everywhere)))
    for (const rule of others) {
      expect(rule.source).not.toContain("*")
      expect(rule.headers.filter(({ key }) => sharedKeys.has(key))).toEqual([])
    }
    expect(new Set(edgeone.map((rule) => rule.source)).size).toBe(edgeone.length)
    // EdgeOne takes no more than this many.
    expect(edgeone.flatMap((rule) => rule.headers).length).toBeLessThanOrEqual(30)
  })

  test("have a new build found at once", () => {
    for (const path of ["/", "/index.html", "/sw.js", "/build-info.json", "/asset-manifest.json", "/manifest.webmanifest"]) {
      expect(headersOf(edgeone.find((rule) => rule.source === path))["Cache-Control"]).toBe("no-cache")
    }
  })
})
