import { describe, expect, test } from "bun:test"
import { createHash } from "node:crypto"
import { existsSync, readdirSync, readFileSync } from "node:fs"
import { join, relative } from "node:path"

const root = join(import.meta.dir, "..")
const RECORD = "docs/vendored-files.md"
const DIRECTORIES = [
  "src/modules/costumes/vendor",
  "src/modules/music-library/wasm",
  "public/basis",
  "public/rank-border/fonts",
]
/** Written here, or text that says what the rest is. */
const OWN_FILE = /\.(md|d\.ts|test\.ts)$|\/LICENSE$/

const recorded = new Map(
  [...readFileSync(join(root, RECORD), "utf8").matchAll(/^\| `([^`]+)` \| `([0-9a-f]{64})` \|$/gm)]
    .map(([, file, sha256]) => [file, sha256]),
)

function filesIn(directory: string): string[] {
  return readdirSync(join(root, directory), { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => relative(root, join(entry.parentPath, entry.name)))
}

describe(RECORD, () => {
  test("lists every vendored file", () => {
    const files = DIRECTORIES.flatMap(filesIn).filter((file) => !OWN_FILE.test(file))
    expect([...recorded.keys()].sort()).toEqual(files.sort())
  })

  test.each([...recorded])("%s is the recorded build", (file, sha256) => {
    expect(createHash("sha256").update(readFileSync(join(root, file))).digest("hex")).toBe(sha256)
  })
})

test("the files that component styles load from public/ exist", () => {
  const named = filesIn("src")
    .filter((file) => file.endsWith(".vue"))
    .flatMap((file) => [...readFileSync(join(root, file), "utf8").matchAll(/url\("(\/[^"]+)"\)/g)].map(([, url]) => url))
  expect(named.length).toBeGreaterThan(0)
  expect(named.filter((url) => !existsSync(join(root, "public", url)))).toEqual([])
})
