import { describe, expect, test } from "bun:test"
import { REPORTED_POLICY } from "../scripts/content-policy"
import { PAGE_SCRIPTS_LOADER } from "../scripts/page-scripts-plugin"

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
    expect(everywhere["Strict-Transport-Security"]).toBe("max-age=2592000")
  })

  // Only reported so far. The browser tests fail on a page that asks for something it does not name.
  test("name the inline scripts of the page and the address of the identity service", async () => {
    const policy = Object.fromEntries(headersOf(edgeone[0])[REPORTED_POLICY].split("; ").map((rule) => {
      const [name, ...sources] = rule.split(" ")
      return [name, sources]
    }))
    const html = await Bun.file(new URL("../index.html", import.meta.url)).text()
    const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((match) => match[1]).concat(PAGE_SCRIPTS_LOADER)
    expect(policy["script-src"].filter((source) => source.startsWith("'sha256-"))).toEqual(
      scripts.map((script) => `'sha256-${new Bun.CryptoHasher("sha256").update(script).digest("base64")}'`),
    )
    expect(policy["script-src"]).not.toContain("'unsafe-inline'")

    const env = await Bun.file(new URL("../.env", import.meta.url)).text()
    const auth = /^VITE_HARUKI_TOOLBOX_AUTH_URL=(.*)$/m.exec(env)?.[1]
    // Its passkey script, and the forms the browser posts there.
    expect(policy["script-src"]).toContain(auth!)
    expect(policy["form-action"]).toContain(auth!)
    // Switched on, the captcha needs its host in script-src.
    expect(env).toContain("ENABLE_CLOUDFLARE_TURNSTILE=false")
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
