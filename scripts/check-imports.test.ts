import { describe, expect, it } from "bun:test"
import { checkImports } from "./check-imports.mjs"

/** What the guard reports for a source tree made of `files` (paths under src/). */
function check(files: Record<string, string>, borrowed: Record<string, string[]> = {}): string[] {
  return checkImports(new Map(Object.entries(files).map(([name, source]) => [`src/${name}`, source])), borrowed)
}

describe("import guard", () => {
  it("accepts imports that go down the layers and concrete files of another module", () => {
    expect(check({
      "main.ts": 'import router from "@/core/router"\n',
      "core/router/index.ts": 'import { webRoutes } from "@/modules/web/routes"\n',
      "modules/web/routes.ts": 'import { eventRoutes } from "@/modules/events/routes"\n',
      "modules/events/routes.ts": 'export const eventRoutes = [() => import("@/modules/events/views/EventDetail.vue")]\n',
      "modules/events/views/EventDetail.vue": '<script setup lang="ts">\nimport { buildHonorView } from "@/modules/ranks/lib/honors"\n</script>\n',
      "modules/ranks/lib/honors.ts": 'import { ref } from "vue"\nimport { useUserStore } from "@/shared/stores/user"\n',
      "shared/stores/user.ts": 'import { request } from "@/core/http/call-api"\nimport "./user.css"\n',
      "core/http/call-api.ts": 'import axios from "axios"\nimport { t } from "@/shared/i18n"\n',
      "shared/i18n/index.ts": "",
    })).toEqual([])
  })

  it("rejects an import from a higher layer, whatever it looks like", () => {
    const report = check({
      "shared/stores/user.ts": "",
      "modules/cards/lib/a.ts": "",
      "lib/one-line.ts": 'import { useUserStore } from "@/shared/stores/user"\n',
      "lib/many-lines.ts": 'import {\n  useUserStore,\n}\nfrom\n  "../shared/stores/user"\n',
      "lib/type.ts": '\nimport type { A } from "@/modules/cards/lib/a"\n',
      "lib/inline-type.ts": 'type A = import("@/modules/cards/lib/a").A\n',
      "lib/reexport.ts": 'export * from "@/shared/stores/user"\n',
      "lib/dynamic.ts": "const load = () => import(\n  /* later */\n  `@/shared/stores/user`\n)\n",
      "components/ui/chip/Chip.vue": '<template><i /></template>\n\n<script lang="ts">\nexport type A = 1\n</script>\n<script setup lang="ts">\nimport { useUserStore } from "@/shared/stores/user"\n</script>\n',
    })
    expect(report.map((line) => line.split(": ")[0])).toEqual([
      'src/lib/one-line.ts:1 "@/shared/stores/user"',
      'src/lib/many-lines.ts:5 "../shared/stores/user"',
      'src/lib/type.ts:2 "@/modules/cards/lib/a"',
      'src/lib/inline-type.ts:1 "@/modules/cards/lib/a"',
      'src/lib/reexport.ts:1 "@/shared/stores/user"',
      'src/lib/dynamic.ts:3 "@/shared/stores/user"',
      'src/components/ui/chip/Chip.vue:7 "@/shared/stores/user"',
    ])
  })

  it("reads code, not text: comments and strings import nothing", () => {
    expect(check({
      "shared/stores/user.ts": "",
      "lib/a.ts": '// import { a } from "@/shared/stores/user"\nconst text = `import b from "@/shared/stores/user"`\nconst r = /`/\n',
    })).toEqual([])
  })

  it("lets a test import what it needs", () => {
    expect(check({
      "shared/stores/user.ts": "",
      "lib/a.test.ts": 'import { useUserStore } from "@/shared/stores/user"\nimport axios from "axios"\n',
      "root.test.ts": "",
    })).toEqual([])
  })

  it("asks for a layer for a new folder", () => {
    expect(check({ "helpers/a.ts": "" })).toEqual([
      "src/helpers/a.ts: belongs to no layer. Add its folder to LAYERS in scripts/check-imports.mjs.",
    ])
  })

  it("rejects barrels in a module", () => {
    expect(check({
      "modules/ranks/index.ts": "",
      "modules/ranks/components/index.ts": "",
    })).toHaveLength(2)
  })

  it("rejects a cycle between modules, also through a third one, and names each import in it", () => {
    const report = check({
      "modules/events/lib/a.ts": 'import { b } from "@/modules/ranks/lib/b"\n',
      "modules/ranks/lib/b.ts": 'import { c } from "@/modules/decks/lib/c"\n',
      "modules/decks/lib/c.ts": 'import type { D } from "@/modules/events/lib/d"\n',
      "modules/events/lib/d.ts": "",
      "modules/home/lib/e.ts": 'import { a } from "@/modules/events/lib/a"\n',
    })
    expect(report).toHaveLength(3)
    expect(report[0]).toStartWith('src/modules/events/lib/a.ts:1 "@/modules/ranks/lib/b": "ranks" imports "events" back')
    expect(report[1]).toStartWith('src/modules/ranks/lib/b.ts:1 "@/modules/decks/lib/c": "decks" imports "ranks" back')
    expect(report[2]).toStartWith('src/modules/decks/lib/c.ts:1 "@/modules/events/lib/d": "events" imports "decks" back')
  })

  it("rejects files that need each other to start, but not a lazy or type import back", () => {
    expect(check({
      "lib/a.ts": 'import { b } from "./b"\n',
      "lib/b.ts": 'import { a } from "./a"\n',
    })).toEqual([
      'src/lib/a.ts:1 "./b": src/lib/b.ts imports src/lib/a.ts back, directly or through other files.',
      'src/lib/b.ts:1 "./a": src/lib/a.ts imports src/lib/b.ts back, directly or through other files.',
    ])
    expect(check({
      "lib/a.ts": 'import { b } from "./b"\n',
      "lib/b.ts": 'import type { A } from "./a"\nconst load = () => import("./a")\n',
    })).toEqual([])
  })

  it("allows a component or composable of another module only as listed, and keeps the list short", () => {
    const files = {
      "modules/events/components/EventSelect.vue": "",
      "modules/events/composables/useEvents.ts": "",
      "modules/decks/lib/a.ts": 'import EventSelect from "@/modules/events/components/EventSelect.vue"\nimport { useEvents } from "@/modules/events/composables/useEvents"\n',
      "modules/decks/lib/b.ts": 'import EventSelect from "@/modules/events/components/EventSelect.vue"\n',
    }
    expect(check(files)).toHaveLength(3)
    expect(check(files, {
      "events/components/EventSelect.vue": ["decks"],
      "events/composables/useEvents.ts": ["decks"],
    })).toEqual([])
    expect(check(files, {
      "events/components/EventSelect.vue": ["decks", "home"],
      "events/composables/useEvents.ts": ["decks"],
    })).toEqual([
      "scripts/check-imports.mjs: BORROWED still lists events/components/EventSelect.vue for home, which no longer imports it. Remove the entry.",
    ])
  })

  it("keeps the router, the route tables and the modules apart from the rest of src/core", () => {
    const report = check({
      "main.ts": 'import router from "@/core/router/index"\n',
      "App.vue": '<script setup lang="ts">\nimport router from "@/core/router"\n</script>\n',
      "core/router/index.ts": 'import { a } from "@/modules/cards/lib/a"\n',
      "core/router/guards.ts": 'import { cardRoutes } from "@/modules/cards/routes"\n',
      "modules/cards/lib/a.ts": "",
      "modules/cards/routes.ts": "",
    })
    expect(report).toHaveLength(3)
    expect(report[0]).toStartWith('src/App.vue:2 "@/core/router": The router names every page')
    expect(report[1]).toStartWith('src/core/router/index.ts:1 "@/modules/cards/lib/a": src/core knows no module')
    expect(report[2]).toStartWith('src/core/router/guards.ts:1 "@/modules/cards/routes": src/core knows no module')
  })

  it("rejects reading cached master files behind the catalog store's back", () => {
    const cache = { "shared/sekai/cache.ts": "" }
    expect(check({
      ...cache,
      "modules/cards/composables/a.ts": 'import { readSekaiMasterFiles as read } from "@/shared/sekai/cache"\n',
      "modules/cards/composables/b.ts": 'const { readSekaiMasterFile } = await import("@/shared/sekai/cache")\n',
    })).toHaveLength(2)
    expect(check({
      ...cache,
      "shared/sekai/catalog-store.ts": 'import { readSekaiMasterFiles } from "./cache"\n',
      "modules/cards/composables/c.ts": 'import { readSekaiMusicMetas } from "@/shared/sekai/cache"\n',
    })).toEqual([])
  })

  it("rejects every way to a second axios client, but not the look at an error or a type", () => {
    const client = {
      "modules/cards/api/default.ts": 'import axios from "axios"\n',
      "modules/cards/api/renamed.ts": 'import { default as http } from "axios"\n',
      "modules/cards/api/namespace.ts": 'import * as http from "axios"\n',
      "modules/cards/api/class.ts": 'import { Axios, isAxiosError } from "axios"\n',
      "modules/cards/api/dynamic.ts": 'const http = (await import("axios")).default.create()\n',
      "modules/cards/api/reexport.ts": 'export * from "axios"\n',
      "modules/cards/api/file.ts": 'import axios from "axios/dist/browser/axios.cjs"\n',
    }
    const report = check(client)
    expect(report.map((line) => line.split(":")[0])).toEqual(Object.keys(client).map((file) => `src/${file}`))
    expect(report[0]).toStartWith('src/modules/cards/api/default.ts:1 "axios": Send requests through request()')

    expect(check({
      "core/http/call-api.ts": 'import axios, { Axios } from "axios"\n',
      "modules/cards/api/a.ts": [
        'import { isAxiosError, type AxiosInstance } from "axios"',
        'import type { AxiosRequestConfig } from "axios"',
        'import type axios from "axios"',
        'export type { AxiosResponse } from "axios"',
        'type Client = import("axios").Axios',
      ].join("\n"),
    })).toEqual([])
  })

  it("rejects paths that climb out of the folder's neighbourhood", () => {
    expect(check({
      "modules/cards/api/a.ts": 'import { b } from "../lib/b"\n',
      "modules/cards/lib/b.ts": "",
      "modules/cards/components/list/C.vue": '<script setup lang="ts">\nimport { b } from "../../lib/b"\n</script>\n',
    })).toEqual([
      'src/modules/cards/components/list/C.vue:2 "../../lib/b": Write the path from src/ ("@/…").',
    ])
  })
})
