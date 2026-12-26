import { readdirSync, readFileSync } from "node:fs"
import { createServer, type ServerResponse } from "node:http"
import type { AddressInfo } from "node:net"
import path from "node:path"
import { expect, test as base } from "@playwright/test"
import { contentPolicyForTests, REPORTED_POLICY } from "../../scripts/content-policy"

/** Written by `bun run e2e:pwa:build`; the specs only read it. */
const DEFAULT_BUILD_DIR = path.resolve(import.meta.dirname, "../../node_modules/.tmp/pwa-dist")

const CONTENT_TYPES: Record<string, string> = {
  ".css": "text/css",
  ".html": "text/html; charset=utf-8",
  ".ico": "image/x-icon",
  ".js": "text/javascript",
  ".json": "application/json",
  ".png": "image/png",
  ".wasm": "application/wasm",
  ".webmanifest": "application/manifest+json",
}

const POLICY = contentPolicyForTests("http://127.0.0.1:9")

/** A deployed build: its files by URL path. */
type Build = ReadonlyMap<string, Buffer>

function readBuild(directory: string): Build {
  const names = readdirSync(directory, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => path.relative(directory, path.join(entry.parentPath, entry.name)).replaceAll(path.sep, "/"))
  return new Map(names.map((name) => [`/${name}`, readFileSync(path.join(directory, name))]))
}

function commitOf(build: Build): string {
  const info = JSON.parse(String(build.get("/build-info.json"))) as { gitCommit: string }
  return info.gitCommit
}

/**
 * The same app as another commit would build it: other names for every hashed
 * file, another commit inside, and so another index.html and another worker.
 */
function rebuild(build: Build, commit: string): Build {
  const hashed = /([\w.~-]+-)([\w-]{8})(\.(?:js|css|wasm|png|woff2?))/g
  const rename = (text: string) => text.replace(hashed, (name, stem: string, hash: string, extension: string) =>
    build.has(`/assets/${name}`) ? `${stem}${[...hash].reverse().join("")}${extension}` : name)
  const current = commitOf(build)
  return new Map([...build].map(([name, content]) => {
    if (!/\.(?:js|css|html|json)$/.test(name)) {
      return [rename(name), content]
    }
    const text = rename(String(content)).replaceAll(current, commit)
    // The worker's precache lists index.html by a hash of its content.
    return [rename(name), Buffer.from(name === "/sw.js" ? text.replace(/(["']?revision["']?:\s*["'])/g, `$1${commit}`) : text)]
  }))
}

export type Answer = (response: ServerResponse) => void

/** What a host sends for a path it does not know: the app's page, with status 200. */
export const pageInstead: Answer = (response) => {
  response.writeHead(200, { "content-type": "text/html; charset=utf-8" }).end("<!doctype html><title>page</title>")
}

export const serverError: Answer = (response) => {
  response.writeHead(503, { "content-type": "text/plain" }).end("unavailable")
}

export class Site {
  readonly origin: string
  private readonly server
  private readonly overrides: { pattern: RegExp, answer: Answer }[] = []
  private build: Build

  private constructor(server: ReturnType<typeof createServer>, build: Build) {
    this.server = server
    this.build = build
    this.origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
  }

  static async open(buildDir: string): Promise<Site> {
    const build = readBuild(buildDir)
    const server = createServer()
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve))
    const site = new Site(server, build)
    server.on("request", (request, response) => {
      const { pathname } = new URL(request.url ?? "/", site.origin)
      const override = site.overrides.find(({ pattern }) => pattern.test(pathname))
      if (override) {
        override.answer(response)
      } else {
        site.serve(pathname, response)
      }
    })
    return site
  }

  private serve(pathname: string, response: ServerResponse) {
    const file = this.build.get(pathname)
    const name = file ? pathname : "/index.html"
    response
      .writeHead(200, {
        "content-type": CONTENT_TYPES[path.extname(name)] ?? "application/octet-stream",
        "cache-control": name.startsWith("/assets/") ? "public, max-age=600" : "no-cache",
        [REPORTED_POLICY]: POLICY,
      })
      .end(file ?? this.build.get("/index.html"))
  }

  /** The URL path of the chunk `name-<hash>.js` of the deployed build. */
  chunk(name: string): string {
    const found = [...this.build.keys()].filter((file) => new RegExp(`^/assets/${name}-[\\w-]{8}\\.js$`).test(file))
    if (found.length !== 1) {
      throw new Error(`Expected one chunk named ${name}, found ${found.length}`)
    }
    return found[0]
  }

  /** The script index.html starts the app with. */
  get entry(): string {
    return /<script type="module"[^>]* src="([^"]+)"/.exec(String(this.build.get("/index.html")))![1]
  }

  /** Answers a path in another way; the returned function puts the real file back. */
  override(target: string | RegExp, answer: Answer): () => void {
    const pattern = typeof target === "string" ? new RegExp(`^${target.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`) : target
    const entry = { pattern, answer }
    this.overrides.unshift(entry)
    return () => {
      this.overrides.splice(this.overrides.indexOf(entry), 1)
    }
  }

  /** Replaces the build by a newer one; the files of the old one are gone. */
  deploy(commit = "ffffffffffff") {
    this.build = rebuild(this.build, commit)
  }

  async close() {
    this.server.closeAllConnections()
    await new Promise((resolve) => this.server.close(resolve))
  }
}

/**
 * Each test has a server, and so an origin, of its own, and `outside` lists
 * what the app asked other hosts for. None of that leaves the browser; a test
 * that needs an answer routes the address itself.
 */
export const test = base.extend<{ buildDir: string, site: Site, outside: string[] }>({
  buildDir: [DEFAULT_BUILD_DIR, { option: true }],
  outside: [async ({ context, site }, use) => {
    const urls: string[] = []
    await context.route((url) => url.origin !== site.origin, (route) => {
      urls.push(route.request().url())
      return route.abort()
    })
    const refused: string[] = []
    context.on("console", (message) => {
      if (/Content Security Policy/i.test(message.text())) refused.push(message.text())
    })
    await use(urls)
    expect(refused, "not named in the content policy of edgeone.json").toEqual([])
  }, { auto: true }],
  site: async ({ buildDir }, use) => {
    const site = await Site.open(buildDir)
    await use(site)
    await site.close()
  },
  baseURL: async ({ site }, use) => use(site.origin),
})

export { expect } from "@playwright/test"
