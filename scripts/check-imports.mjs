/**
 * Checks who imports whom in src/ against the rules of AGENTS.md ("Import
 * Guard"). Everything a file names counts, types and `import()` included,
 * except where a rule says otherwise.
 */
import { readdirSync, readFileSync } from "node:fs"
import path from "node:path"
import ts from "typescript"
import { parse as parseVue } from "vue/compiler-sfc"

/**
 * The layers of src/, lowest first. A file imports from its own layer and the
 * ones below it. The first matching path wins.
 */
const LAYERS = [
    ["src/types/"],
    ["src/shared/i18n/"],
    ["src/lib/", "src/config/"],
    ["src/components/ui/", "src/composables/"],
    ["src/shared/sekai/", "src/shared/stores/", "src/shared/lib/", "src/core/http/", "src/core/session/", "src/pwa.ts", "src/pwa-asset-warmup.ts"],
    ["src/shared/components/"],
    ["src/modules/"],
    ["src/core/router/", "src/account-data-stores.ts", "src/App.vue", "src/main.ts", "src/sw.ts"],
]

/**
 * Components and composables of a module that other modules use. A new one
 * belongs in src/shared; an entry nobody needs any more has to go, so this
 * list only gets shorter.
 */
const BORROWED = {
    "admin-statistics/components/UploadLogsTable.vue": ["admin-users"],
    "auth/components/KratosFieldInput.vue": ["user-settings"],
    "auth/components/KratosFlowMessages.vue": ["user-settings"],
    "auth/composables/useKratosBrowserFlow.ts": ["user-settings"],
    "costumes/components/CostumeViewer.vue": ["cards"],
    "costumes/composables/useCostumeRoleData.ts": ["cards"],
    "events/components/EventBannerImage.vue": ["gachas", "home"],
    "events/components/EventPointTrendChart.vue": ["player-profile"],
    "events/components/EventSelect.vue": ["deck-recommend"],
    "events/components/EventTypeBadge.vue": ["gachas"],
    "events/composables/useEventRecordsMaster.ts": ["player-profile"],
    "home/components/HomeSettingsDialog.vue": ["web"],
    "music-library/components/GlobalMusicPlayer.vue": ["web"],
    "music-library/components/MusicPlaylistAddDialog.vue": ["web"],
    "music-library/components/MusicSelect.vue": ["deck-recommend", "tools"],
    "music-library/composables/useMusicProgressMasterData.ts": ["player-profile"],
    "music-library/composables/useMusicQueue.ts": ["web"],
    "oauth-provider/composables/useOAuthConsent.ts": ["user-settings"],
    "oauth-provider/composables/useOAuthLogin.ts": ["user-settings"],
    "oauth-provider/composables/useOAuthLogout.ts": ["user-settings"],
    "rank-border/components/HonorBadge.vue": ["events", "player-profile"],
    "rank-border/composables/useHonorMaster.ts": ["player-profile"],
    "search/components/GlobalSearchDialog.vue": ["web"],
    "user/components/SidebarUser.vue": ["web"],
}

const MASTER_CACHE = "src/shared/sekai/cache.ts"
const MASTER_CACHE_READERS = ["readSekaiMasterFile", "readSekaiMasterFiles", "*"]
// The deck engine reads its master files in a worker, outside the catalog store.
const MASTER_CACHE_READER_FILES = [
    "src/modules/deck-recommend/lib/main-thread-master.ts",
    "src/modules/deck-recommend/lib/recommend-worker.ts",
]

const isTest = (file) => /(?:\.test|-test-support|-test-storage|-fixtures)\.ts$/.test(file)
const moduleOf = (file) => /^src\/modules\/([^/]+)\//.exec(file)?.[1]
const layerOf = (file) => LAYERS.findIndex((paths) => paths.some((prefix) => file.startsWith(prefix)))

/** The script blocks of a file with the line each one starts on. */
function readScripts(file, source) {
    if (!file.endsWith(".vue")) {
        return [{ code: source, firstLine: 1 }]
    }
    const { script, scriptSetup } = parseVue(source, { filename: file, sourceMap: false }).descriptor
    return [script, scriptSetup]
        .filter((block) => block !== null)
        .map((block) => ({ code: block.content, firstLine: block.loc.start.line }))
}

/**
 * What a file imports: the specifier, its line, the imported values ("*" for all
 * of them, none for types) and whether the import runs the other file as this
 * one starts.
 */
function readImports(file, source) {
    const imports = []
    for (const { code, firstLine } of readScripts(file, source)) {
        const sourceFile = ts.createSourceFile(file, code, ts.ScriptTarget.Latest, false, ts.ScriptKind.TS)
        const add = (specifier, names, runs) => {
            if (specifier && ts.isStringLiteralLike(specifier)) {
                const { line } = sourceFile.getLineAndCharacterOfPosition(specifier.end)
                imports.push({ path: specifier.text, line: firstLine + line, names, runs })
            }
        }
        // `bindings` is what stands between the braces, or the `* as name` in their place.
        const valuesOf = (bindings) => bindings.elements
            ? bindings.elements.filter((element) => !element.isTypeOnly).map((element) => (element.propertyName ?? element.name).text)
            : ["*"]
        const visit = (node) => {
            if (ts.isImportDeclaration(node)) {
                const { name, namedBindings, isTypeOnly = false } = node.importClause ?? {}
                const names = [...(name ? ["default"] : []), ...(namedBindings ? valuesOf(namedBindings) : [])]
                add(node.moduleSpecifier, isTypeOnly ? [] : names, !isTypeOnly)
            } else if (ts.isExportDeclaration(node)) {
                const names = node.exportClause ? valuesOf(node.exportClause) : ["*"]
                add(node.moduleSpecifier, node.isTypeOnly ? [] : names, !node.isTypeOnly)
            } else if (ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword) {
                add(node.arguments[0], ["*"], false)
            } else if (ts.isImportTypeNode(node) && ts.isLiteralTypeNode(node.argument)) {
                add(node.argument.literal, [], false)
            }
            ts.forEachChild(node, visit)
        }
        visit(sourceFile)
    }
    return imports
}

/** The file of `files` an import means; undefined for packages, styles and data. */
function resolveImport(importer, specifier, files) {
    const target = specifier.startsWith("@/")
        ? `src/${specifier.slice(2)}`
        : specifier.startsWith(".") ? path.posix.join(path.posix.dirname(importer), specifier) : null
    return target === null
        ? undefined
        : [target, `${target}.ts`, `${target}/index.ts`].find((candidate) => files.has(candidate))
}

/** The edges of `graph` that are part of a cycle. A graph maps a node to a map of its targets. */
function edgesInCycles(graph) {
    const reach = new Map()
    const reachableFrom = (start) => {
        if (!reach.has(start)) {
            const seen = new Set()
            const queue = [start]
            while (queue.length > 0) {
                for (const target of graph.get(queue.pop())?.keys() ?? []) {
                    if (!seen.has(target)) {
                        seen.add(target)
                        queue.push(target)
                    }
                }
            }
            reach.set(start, seen)
        }
        return reach.get(start)
    }
    return [...graph].flatMap(([from, targets]) => [...targets]
        .filter(([to]) => reachableFrom(to).has(from))
        .map(([to, place]) => ({ from, to, place })))
}

function addEdge(graph, from, to, place) {
    if (!graph.has(from)) {
        graph.set(from, new Map())
    }
    if (!graph.get(from).has(to)) {
        graph.get(from).set(to, place)
    }
}

/**
 * Applies the rules to `sources` (path from the repository root → text).
 * Returns one `file:line "import": why` per violation.
 *
 * @param {Map<string, string>} sources
 * @param {Record<string, string[]>} borrowed
 * @returns {string[]}
 */
export function checkImports(sources, borrowed = BORROWED) {
    const files = new Set(sources.keys())
    const violations = []
    const report = (file, { line, path: specifier }, why) => violations.push(`${file}:${line} "${specifier}": ${why}`)
    const moduleGraph = new Map()
    const fileGraph = new Map()
    const unusedLoans = new Set(Object.entries(borrowed).flatMap(([file, modules]) => modules.map((module) => `${file} for ${module}`)))

    for (const [file, source] of sources) {
        const layer = layerOf(file)
        const module = moduleOf(file)
        if (layer === -1 && !isTest(file)) {
            violations.push(`${file}: belongs to no layer. Add its folder to LAYERS in scripts/check-imports.mjs.`)
        }
        if (module && /\/index\.ts$/.test(file)) {
            violations.push(`${file}: a barrel pulls everything it names into the importer's chunk. Import the concrete files.`)
        }

        for (const item of readImports(file, source)) {
            if (item.path.startsWith("../../")) {
                report(file, item, "Write the path from src/ (\"@/…\").")
            }
            if (/^axios(?:\/|$)/.test(item.path) && item.names.some((name) => name !== "isAxiosError")
                && !file.startsWith("src/core/http/") && !isTest(file)) {
                report(file, item, "Send requests through request() of src/core/http/call-api.ts. Outside src/core/http, only isAxiosError and types come from axios.")
            }
            const target = resolveImport(file, item.path, files)
            if (target === undefined || isTest(file)) {
                continue
            }

            if (layerOf(target) > layer && layer !== -1) {
                report(file, item, `Imports go down the layers only (${LAYERS.map(([first]) => first).join(" < ")}). Move what both need to the lower one, or hand it in as an argument or a prop.`)
            }
            if (target === "src/core/router/index.ts" && file !== "src/main.ts") {
                report(file, item, "The router names every page. Use useRouter(), or take the router as an argument.")
            }
            if (file.startsWith("src/core/") && moduleOf(target) && !(file === "src/core/router/index.ts" && target.endsWith("/routes.ts"))) {
                report(file, item, "src/core knows no module; only the router imports the route table.")
            }
            if (module && target === MASTER_CACHE && !MASTER_CACHE_READER_FILES.includes(file)
                && item.names.some((name) => MASTER_CACHE_READERS.includes(name))) {
                report(file, item, "Read game data through a shared index, useCatalogResource or useSekaiCatalogStore().readFiles(): they repair a cached file whose record is gone, a direct read returns nothing.")
            }

            const targetModule = moduleOf(target)
            if (module && targetModule && targetModule !== module) {
                addEdge(moduleGraph, module, targetModule, { file, item })
                const targetFile = target.slice("src/modules/".length)
                if (/\.vue$|\/(?:components|composables|views)\//.test(targetFile)
                    && !unusedLoans.delete(`${targetFile} for ${module}`)
                    && !borrowed[targetFile]?.includes(module)) {
                    report(file, item, `A component or composable of the module "${targetModule}". What two modules show belongs in src/shared.`)
                }
            }
            // The primitives in components/ui and their index files import each other by design.
            if (item.runs && !file.startsWith("src/components/ui/")) {
                addEdge(fileGraph, file, target, { file, item })
            }
        }
    }

    for (const { from, to, place } of edgesInCycles(moduleGraph)) {
        report(place.file, place.item, `"${to}" imports "${from}" back, directly or through other modules. Move what they share to src/shared.`)
    }
    for (const { from, to, place } of edgesInCycles(fileGraph)) {
        report(place.file, place.item, `${to} imports ${from} back, directly or through other files.`)
    }
    for (const loan of unusedLoans) {
        violations.push(`scripts/check-imports.mjs: BORROWED still lists ${loan}, which no longer imports it. Remove the entry.`)
    }
    return violations
}

if (import.meta.main) {
    const sources = new Map(readdirSync("src", { recursive: true, withFileTypes: true })
        .filter((entry) => entry.isFile() && /\.(?:ts|vue)$/.test(entry.name) && !entry.name.endsWith(".d.ts"))
        .map((entry) => path.join(entry.parentPath, entry.name))
        .map((file) => [file.replaceAll(path.sep, "/"), readFileSync(file, "utf8")]))
    const violations = checkImports(sources)
    if (violations.length > 0) {
        console.error(`Import guard: ${violations.length} problem(s), see "Import Guard" in AGENTS.md`)
        console.error(violations.map((violation) => `- ${violation}`).join("\n"))
        process.exit(1)
    }
}
