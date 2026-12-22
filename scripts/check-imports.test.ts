import { afterEach, describe, expect, it } from "bun:test"
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import path from "node:path"

const SCRIPT = path.join(import.meta.dir, "check-imports.mjs")
const roots: string[] = []

afterEach(() => {
  for (const root of roots.splice(0)) {
    rmSync(root, { recursive: true, force: true })
  }
})

/** Runs the guard on a source tree made of `files`; returns what it reports ("" when it passes). */
function checkImports(files: Record<string, string>): string {
  const root = mkdtempSync(path.join(tmpdir(), "check-imports-"))
  roots.push(root)
  for (const [name, content] of Object.entries(files)) {
    const file = path.join(root, "src", name)
    mkdirSync(path.dirname(file), { recursive: true })
    writeFileSync(file, content)
  }
  const result = Bun.spawnSync([process.execPath, SCRIPT], { cwd: root })
  expect(result.exitCode).toBe(result.stderr.length > 0 ? 1 : 0)
  return result.stderr.toString()
}

describe("import guard", () => {
  it("accepts a module that imports concrete files of another one", () => {
    expect(checkImports({
      "modules/events/views/EventDetail.vue": 'import { buildHonorView } from "@/modules/ranks/lib/honors"\n',
      "modules/ranks/lib/honors.ts": 'import { ref } from "vue"\n',
    })).toBe("")
  })

  it("rejects module and api barrels, static or dynamic, from anywhere", () => {
    const report = checkImports({
      "App.vue": 'const Search = () => import("@/modules/search")\n',
      "modules/events/lib/a.ts": 'import { b } from "@/modules/ranks/api"\n',
      "modules/events/lib/c.ts": 'import {\n  d,\n} from "@/modules/events/index.ts"\n',
    })
    expect(report).toContain('src/App.vue:1 contains "@/modules/search"')
    expect(report).toContain('src/modules/events/lib/a.ts:1 contains "@/modules/ranks/api"')
    expect(report).toContain('src/modules/events/lib/c.ts:3 contains "@/modules/events/index.ts"')
  })

  it("rejects a cycle between modules, also through a third one, and names each import in it", () => {
    const report = checkImports({
      "modules/events/lib/a.ts": 'import { b } from "@/modules/ranks/lib/b"\n',
      "modules/ranks/lib/b.ts": 'import { c } from "../../decks/lib/c"\n',
      "modules/decks/lib/c.ts": 'import type { A } from "@/modules/events/lib/a"\n',
      "modules/home/lib/d.ts": 'import { a } from "@/modules/events/lib/a"\n',
    })
    expect(report).toContain('src/modules/events/lib/a.ts:1 contains "@/modules/ranks/lib/b"')
    expect(report).toContain('src/modules/ranks/lib/b.ts:1 contains "../../decks/lib/c"')
    expect(report).toContain('src/modules/decks/lib/c.ts:1 contains "@/modules/events/lib/a"')
    expect(report).not.toContain("home")
  })

  it("rejects reading cached master files behind the catalog store's back", () => {
    expect(checkImports({
      "modules/cards/composables/a.ts": 'import { readSekaiMasterFiles } from "@/shared/sekai/cache"\n',
    })).toContain('src/modules/cards/composables/a.ts:1 contains "readSekaiMasterFiles"')
    expect(checkImports({
      "shared/sekai/catalog-store.ts": 'import { readSekaiMasterFiles } from "@/shared/sekai/cache"\n',
    })).toBe("")
  })
})
