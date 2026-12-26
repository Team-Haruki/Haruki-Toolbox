import { describe, expect, it } from "bun:test"
import type { Rolldown } from "vite"
import { createMemoryHistory, createRouter, type RouteRecordRaw } from "vue-router"
import { collectPageScripts, DIRECTLY_OPENED_PAGES, PAGE_SCRIPTS_LOADER, renderPageScriptsTable } from "./page-scripts-plugin"

// By its address: a typed import would make every page part of the scripts' type check.
const { webRoutes } = await import(new URL("../src/modules/web/routes.ts", import.meta.url).href) as { webRoutes: RouteRecordRaw[] }

function chunk(fileName: string, imports: string[], view?: string) {
  return {
    type: "chunk",
    fileName,
    imports,
    isEntry: fileName === "entry.js",
    isDynamicEntry: view !== undefined,
    facadeModuleId: view === undefined ? null : `/repo/${view}`,
  }
}

const bundle = Object.fromEntries([
  chunk("entry.js", ["vue.js"]),
  chunk("vue.js", []),
  chunk("list.js", ["vue.js", "kit.js", "catalog.js"], "src/List.vue"),
  chunk("detail.js", ["catalog.js"], "src/Detail.vue"),
  chunk("catalog.js", ["kit.js"]),
  chunk("kit.js", ["vue.js"]),
].map((output) => [output.fileName, output])) as unknown as Rolldown.OutputBundle

const pages = [
  { path: "/", view: "src/Detail.vue" },
  { path: "/cards", view: "src/List.vue" },
  { path: "/cards/:id", view: "src/Detail.vue" },
]

/** The scripts index.html asks for when it is opened on `pathname`. */
function askedFor(pathname: string): string[] {
  const links: { rel?: string; href?: string }[] = []
  const table = renderPageScriptsTable(collectPageScripts(bundle, pages))
  const document = {
    getElementById: () => ({ textContent: table }),
    createElement: () => ({}),
    head: { appendChild: (link: object) => links.push(link) },
  }
  new Function("location", "document", PAGE_SCRIPTS_LOADER)({ pathname }, document)
  expect(links.every((link) => link.rel === "modulepreload")).toBe(true)
  return links.map((link) => link.href ?? "")
}

describe("the scripts index.html asks for", () => {
  it("are the page's own, without those of the entry", () => {
    expect(askedFor("/cards")).toEqual(["/list.js", "/kit.js", "/catalog.js"])
    expect(askedFor("/cards/12")).toEqual(["/detail.js", "/catalog.js", "/kit.js"])
    expect(askedFor("/")).toEqual(askedFor("/cards/12"))
  })

  it("are none on a page that is not listed", () => {
    expect(askedFor("/cards/box")).toEqual([])
    expect(askedFor("/cards/12/more")).toEqual([])
    expect(askedFor("/admin")).toEqual([])
  })

  it("stop the build when a view has moved", () => {
    expect(() => collectPageScripts(bundle, [{ path: "/cards", view: "src/Gone.vue" }])).toThrow(/src\/Gone\.vue/)
  })
})

describe("the pages index.html knows", () => {
  const router = createRouter({ history: createMemoryHistory(), routes: webRoutes })

  it.each(DIRECTLY_OPENED_PAGES.map(({ path, view }) => [path, view]))("%s opens %s to everybody", (path, view) => {
    const { matched } = router.resolve(path.replace(":id", "12"))
    expect(String(matched.at(-1)?.components?.default)).toContain(view.replace("src/", ""))
    expect(matched.some(({ meta }) => meta.requiresAuth || meta.requiresAdmin || meta.requiresSuperAdmin)).toBe(false)
  })
})
