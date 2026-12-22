import { promises as fs } from "node:fs"
import path from "node:path"

const ROOT = process.cwd()
const SRC_DIR = path.join(ROOT, "src")

const FILE_EXTENSIONS = new Set([".ts", ".tsx", ".js", ".jsx", ".vue", ".mjs", ".cjs"])

const MODULE_BARREL_PATH = /^@\/modules\/[a-z0-9-]+(?:\/api)?(?:\/index(?:\.[a-z]+)?|\/)?$/

const MASTER_CACHE_READER = /\breadSekaiMasterFiles?\b/

// The deck engine reads its master files in a worker, outside the catalog store.
const MASTER_CACHE_READER_FILES = new Set([
    "src/modules/deck-recommend/lib/main-thread-master.ts",
    "src/modules/deck-recommend/lib/recommend-worker.ts",
])

const IMPORT_PATH_PATTERNS = [
    /from\s+["']([^"']+)["']/,
    /import\s+["']([^"']+)["']/,
    /import\(\s*["']([^"']+)["']\s*\)/,
]

const BANNED_TOKENS = [
    { token: '@/components/pages/', message: 'Use module-local views/components paths instead of "@/components/pages/*".' },
    { token: '@/components/WebLayout.vue', message: 'Use "@/modules/web/views/WebLayout.vue".' },
    { token: '@/components/Turnstile.vue', message: 'Use "@/shared/components/Turnstile.vue".' },
    { token: '@/api/', message: 'Use a file of "@/modules/*/api/" for business APIs or "@/core/http/call-api" for HTTP client.' },
    { token: 'from "@/api"', message: 'Use a file of "@/modules/*/api/" for business APIs.' },
    { token: "from '@/api'", message: 'Use a file of "@/modules/*/api/" for business APIs.' },
    { token: '@/store', message: 'Use "@/shared/stores/user".' },
    { token: '@/settingsStore', message: 'Use "@/shared/stores/settings".' },
    { token: '@/router', message: 'Use "@/core/router".' },
    { token: "from './router'", message: 'Use "@/core/router".' },
    { token: 'from "./router"', message: 'Use "@/core/router".' },
    { token: '@/lib/ticket-display', message: 'Use "@/modules/tickets/lib/display".' },
]

// The router collects the modules' route tables; nothing else in src/core may know a module.
const ROUTE_TABLE_IMPORTER = "src/core/router/index.ts"
const ROUTER_IMPORTER = "src/main.ts"

async function collectFiles(dir) {
    const entries = await fs.readdir(dir, { withFileTypes: true })
    const files = []
    for (const entry of entries) {
        const fullPath = path.join(dir, entry.name)
        if (entry.isDirectory()) {
            files.push(...(await collectFiles(fullPath)))
            continue
        }
        if (!entry.isFile()) {
            continue
        }
        if (FILE_EXTENSIONS.has(path.extname(entry.name))) {
            files.push(fullPath)
        }
    }
    return files
}

function getModuleNameFromFilePath(filePath) {
    const normalizedPath = filePath.replaceAll(path.sep, "/")
    const match = normalizedPath.match(/\/src\/modules\/([^/]+)\//)
    if (!match) {
        return null
    }
    return match[1]
}

function isModuleApiFile(filePath, moduleName) {
    const normalizedPath = filePath.replaceAll(path.sep, "/")
    return normalizedPath.includes(`/src/modules/${moduleName}/api/`)
}

function isModuleIndexFile(filePath, moduleName) {
    const normalizedPath = normalizePath(filePath)
    return new RegExp(`/src/modules/${moduleName}/index\\.[a-z]+$`).test(normalizedPath)
}

function stripKnownExtension(value) {
    for (const extension of FILE_EXTENSIONS) {
        if (value.endsWith(extension)) {
            return value.slice(0, -extension.length)
        }
    }
    return value
}

function normalizePath(value) {
    return value.replaceAll(path.sep, "/")
}

function resolveImportTarget(filePath, importPath) {
    return stripKnownExtension(normalizePath(path.resolve(path.dirname(filePath), importPath)))
}

function extractImportPaths(line) {
    const paths = []
    for (const pattern of IMPORT_PATH_PATTERNS) {
        const match = line.match(pattern)
        if (match?.[1]) {
            paths.push(match[1])
        }
    }
    return paths
}

function createViolation(filePath, line, token, message) {
    return { filePath, line, token, message }
}

function createScanContext(filePath) {
    const currentModule = getModuleNameFromFilePath(filePath)
    const moduleRootPath = currentModule
        ? normalizePath(path.join(ROOT, "src", "modules", currentModule))
        : ""
    return {
        filePath,
        relativePath: normalizePath(path.relative(ROOT, filePath)),
        currentModule,
        inCurrentModuleApiDir: currentModule ? isModuleApiFile(filePath, currentModule) : false,
        isCurrentModuleIndex: currentModule ? isModuleIndexFile(filePath, currentModule) : false,
        moduleRootPath,
        moduleApiRootPath: `${moduleRootPath}/api`,
    }
}

function scanBannedTokens(context, line, lineNumber) {
    const violations = []
    for (const rule of BANNED_TOKENS) {
        if (line.includes(rule.token)) {
            violations.push(createViolation(context.filePath, lineNumber, rule.token, rule.message))
        }
    }
    return violations
}

function scanModuleBarrelImports(context, line, lineNumber) {
    return extractImportPaths(line)
        .filter((importPath) => MODULE_BARREL_PATH.test(importPath))
        .map((importPath) => createViolation(
            context.filePath,
            lineNumber,
            importPath,
            "Import the concrete file, not a module or api barrel: a barrel pulls everything it names into the importer's chunk.",
        ))
}

function scanMasterCacheReaders(context, line, lineNumber) {
    const allowed = !context.currentModule
        || /\.test\.[a-z]+$/.test(context.filePath)
        || MASTER_CACHE_READER_FILES.has(context.relativePath)
    const match = allowed ? null : line.match(MASTER_CACHE_READER)
    if (!match) {
        return []
    }
    return [createViolation(
        context.filePath,
        lineNumber,
        match[0],
        "Read game data through a shared index, useCatalogResource or useSekaiCatalogStore().readFiles(): they repair a cached file whose record is gone, a direct read returns nothing.",
    )]
}

function isOwnModuleIndexTarget(context, targetPath) {
    return targetPath === context.moduleRootPath || targetPath === `${context.moduleRootPath}/index`
}

function isOwnApiBarrelTarget(context, targetPath) {
    return targetPath === context.moduleApiRootPath || targetPath === `${context.moduleApiRootPath}/index`
}

function scanRelativeImports(context, line, lineNumber) {
    for (const importPath of extractImportPaths(line)) {
        if (!importPath.startsWith(".")) {
            continue
        }

        const targetPath = resolveImportTarget(context.filePath, importPath)
        if (isOwnModuleIndexTarget(context, targetPath)) {
            return [createViolation(
                context.filePath,
                lineNumber,
                importPath,
                "Module internals must not import their own index barrel via relative paths. Import concrete subpaths such as ./api/user or ./composables/list.",
            )]
        }

        const canImportApiBarrel = context.inCurrentModuleApiDir || context.isCurrentModuleIndex
        if (!canImportApiBarrel && isOwnApiBarrelTarget(context, targetPath)) {
            return [createViolation(
                context.filePath,
                lineNumber,
                importPath,
                "Module internals must not import their own api barrel via relative paths. Import concrete api files such as ./api/user or ./api/list.",
            )]
        }
    }
    return []
}

function scanIndexRoutesReexport(context, line, lineNumber) {
    if (!context.isCurrentModuleIndex) {
        return []
    }

    for (const importPath of extractImportPaths(line)) {
        if (!importPath.startsWith(".")) {
            continue
        }
        if (resolveImportTarget(context.filePath, importPath) !== `${context.moduleRootPath}/routes`) {
            continue
        }
        return [createViolation(
            context.filePath,
            lineNumber,
            importPath,
            "Module barrels must not re-export ./routes. The route table names every lazily-loaded view in the module, so a barrel carrying it welds each consumer to all of those chunks: editing one view then rehashes every chunk that imports the barrel, and the PWA re-downloads all of them. @/modules/web/routes imports each module's routes by concrete subpath.",
        )]
    }
    return []
}

function scanCoreImports(context, line, lineNumber) {
    const file = normalizePath(path.relative(ROOT, context.filePath))
    const violations = []
    for (const importPath of extractImportPaths(line)) {
        if (file.startsWith("src/core/") && file !== ROUTE_TABLE_IMPORTER && importPath.startsWith("@/modules/")) {
            violations.push(createViolation(
                context.filePath,
                lineNumber,
                importPath,
                "src/core must not depend on a feature module. Move what core needs into src/core, src/shared or src/lib.",
            ))
        }
        if (file !== ROUTER_IMPORTER && /^@\/core\/router(\/index)?$/.test(importPath)) {
            violations.push(createViolation(
                context.filePath,
                lineNumber,
                importPath,
                "Only src/main.ts imports the router: it names every page, so whoever imports it depends on all of them. Use useRouter(), or take the router as an argument.",
            ))
        }
    }
    return violations
}

function scanModuleLine(context, line, lineNumber) {
    if (!context.currentModule) {
        return []
    }
    return [
        ...scanRelativeImports(context, line, lineNumber),
        ...scanIndexRoutesReexport(context, line, lineNumber),
    ]
}

function scanFile(filePath, content) {
    const context = createScanContext(filePath)
    const violations = []
    for (const [index, line] of content.split(/\r?\n/).entries()) {
        const lineNumber = index + 1
        violations.push(...scanBannedTokens(context, line, lineNumber))
        violations.push(...scanCoreImports(context, line, lineNumber))
        violations.push(...scanModuleBarrelImports(context, line, lineNumber))
        violations.push(...scanMasterCacheReaders(context, line, lineNumber))
        violations.push(...scanModuleLine(context, line, lineNumber))
    }
    return violations
}

/** Records which other modules a module file imports, with the first place it does so. */
function collectModuleEdges(filePath, content, edges) {
    const currentModule = getModuleNameFromFilePath(filePath)
    if (!currentModule || /\.test\.[a-z]+$/.test(filePath)) {
        return
    }
    const targets = edges.get(currentModule) ?? new Map()
    edges.set(currentModule, targets)
    for (const [index, line] of content.split(/\r?\n/).entries()) {
        for (const importPath of extractImportPaths(line)) {
            const target = importPath.startsWith("@/")
                ? path.join(SRC_DIR, importPath.slice(2))
                : path.resolve(path.dirname(filePath), importPath)
            const imported = getModuleNameFromFilePath(target)
            if (imported && imported !== currentModule && !targets.has(imported)) {
                targets.set(imported, { filePath, line: index + 1, token: importPath })
            }
        }
    }
}

function collectReachableModules(start, edges) {
    const reachable = new Set()
    const queue = [start]
    while (queue.length > 0) {
        for (const target of edges.get(queue.pop())?.keys() ?? []) {
            if (!reachable.has(target)) {
                reachable.add(target)
                queue.push(target)
            }
        }
    }
    return reachable
}

function findModuleCycleViolations(edges) {
    const reachable = new Map([...edges.keys()].map((module) => [module, collectReachableModules(module, edges)]))
    const violations = []
    for (const [module, targets] of edges) {
        for (const [target, place] of targets) {
            const inCycle = reachable.get(target)?.has(module)
            if (inCycle) {
                violations.push(createViolation(
                    place.filePath,
                    place.line,
                    place.token,
                    `"${target}" imports "${module}" back, directly or through other modules. Move what they share to src/shared.`,
                ))
            }
        }
    }
    return violations
}

async function main() {
    const files = await collectFiles(SRC_DIR)
    const violations = []
    const moduleEdges = new Map()
    for (const file of files) {
        const content = await fs.readFile(file, "utf8")
        violations.push(...scanFile(file, content))
        collectModuleEdges(file, content, moduleEdges)
    }
    violations.push(...findModuleCycleViolations(moduleEdges))

    if (violations.length === 0) {
        return
    }

    console.error("Architecture import guard failed:")
    for (const item of violations) {
        const rel = path.relative(ROOT, item.filePath)
        console.error(`- ${rel}:${item.line} contains "${item.token}"`)
        console.error(`  ${item.message}`)
    }
    process.exit(1)
}

main().catch((err) => {
    console.error(err)
    process.exit(1)
})
