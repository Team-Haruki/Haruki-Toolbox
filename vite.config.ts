import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import vue from '@vitejs/plugin-vue'
import { defineConfig, loadEnv, type Plugin, type ProxyOptions, type Rolldown } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'
import vueDevTools from 'vite-plugin-vue-devtools'
import { cubismCorePlugin } from './scripts/cubism-core-plugin.ts'
import { pageScriptsPlugin } from './scripts/page-scripts-plugin.ts'

const packagePattern = (...packages: string[]) =>
    new RegExp(`node_modules/(?:${packages.map((name) => name.replace(/[/@.]/g, (ch) => `\\${ch}`)).join('|')})/`)

// Chunking aims at few requests on the way to first paint: the site is served
// over HTTP/1.1 (six connections), where every small chunk costs a slot.
// A group also takes the dependencies of what it matches, and an earlier group
// wins, so libraries are listed before the app code that uses them.
const sharedAppCode = /\/src\/(?:shared|components|composables|lib)\/(?!i18n\/messages\/|sekai\/indexes\/|(?:components|lib)\/admin\/)/

/**
 * Code this many views load goes into one file per kind. The host speaks
 * HTTP/1.1, six requests at a time, so forty small files cost a visitor more
 * than the few kilobytes a page does not use.
 */
const SHARED_BY_MOST_PAGES = 11

const chunkGroups: Rolldown.CodeSplittingGroup[] = [
    {
        // '@vue' must be listed: the scoped runtime packages (@vue/runtime-dom
        // etc.) otherwise fall through and get fused into whichever vendor
        // chunk the bundler picks (historically vendor-chart, putting unovis on
        // every page's critical path).
        name: 'vendor-vue',
        test: packagePattern('vue', '@vue', 'vue-router', 'pinia'),
    },
    {
        // What the entry itself needs from other libraries: changes only with
        // a dependency update, so it stays cached across releases.
        name: 'vendor-base',
        test: /node_modules\//,
        tags: ['$initial'],
    },
    {
        name: 'vendor-chart',
        test: packagePattern('@unovis/ts', '@unovis/vue'),
    },
    {
        // The primitives the layout is made of (sidebar, sheet, menus,
        // tooltips), which every page loads. A primitive missing from this
        // list still works; it only lands in the groups below. The calendar's
        // helpers in `shared` stay out: they bring the date library along.
        name: 'vendor-ui',
        test: /node_modules\/(?:reka-ui\/dist\/(?:shared\/(?!use(?:Calendar|DateFormatter))|(?:Avatar|Collapsible|Collection|component|ConfigProvider|Dialog|DismissableLayer|DropdownMenu|FocusScope|Label|Menu|Popper|Presence|Primitive|RovingFocus|Separator|Teleport|Tooltip|VisuallyHidden)\/)|@floating-ui\/|aria-hidden\/)/,
    },
    {
        name: 'vendor-icons',
        test: packagePattern('lucide-vue-next'),
    },
    {
        // Selects, switches, popovers: what most pages use on top.
        name: 'vendor-ui-kit',
        test: packagePattern('reka-ui'),
        minShareCount: SHARED_BY_MOST_PAGES,
    },
    {
        // The rest, split by who uses it: a calendar loads with the pages
        // that have one.
        name: 'vendor-ui-more',
        test: packagePattern('reka-ui', '@internationalized/date'),
        entriesAware: true,
        entriesAwareMergeThreshold: 8 * 1024,
    },
    {
        // The layout wraps every route, so it and what it imports are one file.
        name: 'app-shell',
        test: /\/src\/modules\/web\/views\/WebLayout\.vue/,
    },
    {
        // The rest of the entry's own code. Without a group of its own it is
        // merged into `app-common`, which then loads with every page.
        name: 'app-boot',
        test: /\/src\//,
        tags: ['$initial'],
    },
    {
        // What a page of nothing but a form uses (login, registration).
        name: 'app-base',
        test: /\/src\/(?:shared\/components\/PageHeader\.vue|components\/ui\/(?:input|label)\/)/,
    },
    {
        name: 'app-kit',
        test: sharedAppCode,
        minShareCount: SHARED_BY_MOST_PAGES,
    },
    {
        // The three groups below are used together, by the pages about cards,
        // songs, events and gachas. A file per component would be a round trip
        // for every six of them.
        name: 'catalog-list',
        test: /\/src\/(?:shared\/components\/catalog\/Catalog(?:ResultsBar|PageShell|FilterPanel|CharacterPicker|ChipsField|SearchField|SelectField|Pagination)\.vue|composables\/use(?:RouteQueryState|CatalogScrollMemory|PagedSlice)\.ts|lib\/pagination-window\.ts)/,
    },
    {
        name: 'catalog-common',
        test: /\/src\/shared\/(?:components\/(?:catalog\/Catalog(?:ZonedTime|TimeZoneHint|StatusBadge|InlineError|SectionError|EntityGrid|RegionSelect|ErrorState|EmptyState|DownloadProgress|DetailShell|DetailSection)|Sekai(?:CardThumbnail|RarityStars|AttrIcon|CharacterAvatar|UnitLogo))\.vue|sekai\/catalog-section-state\.ts)/,
    },
    {
        name: 'sekai-indexes',
        test: /\/src\/shared\/sekai\/indexes\//,
    },
    {
        // Code only some pages share, again split by who uses it. The admin kit
        // stays out: merging by size would load it with public pages.
        name: 'app-common',
        test: sharedAppCode,
        minShareCount: 2,
        entriesAware: true,
        entriesAwareMergeThreshold: 8 * 1024,
    },
]

const packageJson = JSON.parse(
    readFileSync(new URL('./package.json', import.meta.url), 'utf8'),
) as { version?: string, harukiToolbox?: { minSupportedVersion?: string } }

const RELEASE_VERSION = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/

// The oldest app version this deployment still supports, published in
// build-info.json. A running tab below it reloads into the deployed build
// even when the reader has unsaved input (after a grace period); tabs at or
// above it only get the update prompt. Bump it in package.json
// (`harukiToolbox.minSupportedVersion`) together with any deploy that breaks
// older builds: removed backend routes or hosts, changed API contracts.
function resolveMinSupportedVersion(version: string) {
    const minimum = packageJson.harukiToolbox?.minSupportedVersion?.trim()
    if (!minimum) {
        throw new Error('package.json harukiToolbox.minSupportedVersion is required')
    }
    if (!RELEASE_VERSION.test(minimum)) {
        throw new Error(`harukiToolbox.minSupportedVersion "${minimum}" is not a major.minor.patch version`)
    }
    const [current, floor] = [version, minimum].map((value) => value.split('-')[0].split('.').map(Number))
    const comparison = current.map((part, index) => part - floor[index]).find((difference) => difference !== 0) ?? 0
    if (comparison < 0) {
        throw new Error(`harukiToolbox.minSupportedVersion ${minimum} is newer than the app version ${version}`)
    }
    return minimum
}

function shortenGitCommit(hash: string) {
    return hash.trim().slice(0, 12)
}

function resolveGitCommit() {
    const ciGitCommit = [
        process.env.VITE_HARUKI_TOOLBOX_GIT_COMMIT,
        process.env.VITE_HARUKI_TOOLBOX_GIT_HASH,
        process.env.GITHUB_SHA,
        process.env.CF_PAGES_COMMIT_SHA,
        process.env.VERCEL_GIT_COMMIT_SHA,
    ].find((hash): hash is string => !!hash)

    if (ciGitCommit) {
        return shortenGitCommit(ciGitCommit)
    }

    try {
        return shortenGitCommit(
            execFileSync('/usr/bin/git', ['rev-parse', '--short=12', 'HEAD'], {
                encoding: 'utf8',
                stdio: ['ignore', 'pipe', 'ignore'],
            }),
        )
    } catch {
        return 'unknown'
    }
}

const appVersion = packageJson.version ?? '0.0.0'

const appBuildInfo = {
    version: appVersion,
    gitCommit: resolveGitCommit(),
    buildTime: new Date().toISOString(),
    minSupportedVersion: resolveMinSupportedVersion(appVersion),
}

const localDevHost = 'haruki-dev-local.seiunx.com'
const localDevCert = new URL('./certs/haruki-dev-local.seiunx.com.pem', import.meta.url)
const localDevKey = new URL('./certs/haruki-dev-local.seiunx.com-key.pem', import.meta.url)

function resolveLocalDevServer(command: string, mode: string) {
    // Playwright must behave the same in local checkouts and CI, where the
    // gitignored development certificates are unavailable. That holds for
    // both of its modes: `e2e` and the real-Kratos `kratos`.
    if (command !== 'serve' || mode === 'e2e' || mode === 'kratos' || !existsSync(localDevCert) || !existsSync(localDevKey)) {
        return undefined
    }

    return {
        host: '127.0.0.1',
        allowedHosts: [localDevHost],
        port: 5173,
        strictPort: true,
        https: {
            cert: readFileSync(localDevCert),
            key: readFileSync(localDevKey),
        },
    }
}

// Pages most visitors never open: their chunks stay a pay-on-use download.
const PAY_ON_USE_VIEWS = [
    /\/src\/modules\/admin(?:-[a-z-]+)?\//,
    /\/src\/modules\/tickets\/views\/admin\//,
    /\/i18n\/messages\/[^/]+\/[^/]+-admin\.ts$/,
    /\/src\/modules\/story\/engine\//,
    /\/src\/modules\/costumes\/vendor\//,
    /\/node_modules\//,
]

// What every page needs besides the entry: warmed before the pages themselves.
const BOOT_MODULES = [
    /\/src\/modules\/web\/views\/WebLayout\.vue$/,
    /\/i18n\/messages\/[^/]+\/[^/]+-core\.ts$/,
]

type BundleOutput = Record<string, {
    type: 'asset' | 'chunk'
    isEntry?: boolean
    facadeModuleId?: string | null
    moduleIds?: string[]
    imports?: string[]
    dynamicImports?: string[]
    code?: string
    source?: string | Uint8Array
    viteMetadata?: { importedCss?: Set<string> }
}>

/**
 * The build files a visitor may reach by browsing: everything the entry
 * imports, following lazy imports except into a pay-on-use view. Files nothing
 * reaches (a map renderer's worker that a chart library emits) are left out.
 * They come in the order they matter, in case not all of them get fetched: the
 * entry, what every page needs, and then page by page.
 */
function collectWarmableFiles(bundle: BundleOutput) {
    const reached = new Set<string>()
    const lazy: string[] = []
    const add = (fileName: string) => {
        const chunk = bundle[fileName]
        if (reached.has(fileName) || chunk?.type !== 'chunk') {
            return
        }
        reached.add(fileName)
        chunk.viteMetadata?.importedCss?.forEach((css) => reached.add(css))
        chunk.imports?.forEach(add)
        lazy.push(...(chunk.dynamicImports ?? []).filter((target) => {
            const facade = bundle[target]?.facadeModuleId ?? ''
            return !PAY_ON_USE_VIEWS.some((pattern) => pattern.test(facade))
        }))
    }

    Object.keys(bundle).filter((fileName) => bundle[fileName].isEntry).forEach(add)
    lazy.filter((fileName) => bundle[fileName]?.moduleIds?.some((id) => BOOT_MODULES.some((pattern) => pattern.test(id)))).forEach(add)
    // Grows while it is read, by what the pages import in turn.
    for (const fileName of lazy) {
        add(fileName)
    }
    return [...reached]
}

/** The language of a chunk with messages; a visitor needs their own and the default one. */
function localeOf(output: BundleOutput[string]) {
    return /\/i18n\/messages\/([^/]+)\/[^/]+\.ts$/.exec(output.facadeModuleId ?? '')?.[1]
}

// The Service Worker no longer precaches the build, so nothing pulls the
// lazily-loaded route chunks until the user navigates to them. This manifest
// lets the running app warm them in the background, in parallel — including
// the chunks of a *newer* deployment, so the reload after an update prompt
// lands on an already-cached build.
function assetManifestPlugin(): Plugin {
    return {
        name: 'haruki-asset-manifest',
        generateBundle(_options, bundle) {
            const outputs = bundle as unknown as BundleOutput
            const files = collectWarmableFiles(outputs)
                .filter((fileName) => /^assets\/.+\.(?:js|css)$/.test(fileName))
                .map((fileName) => ({
                    url: `/${fileName}`,
                    bytes: Buffer.byteLength(outputs[fileName].code ?? outputs[fileName].source ?? ''),
                    locale: localeOf(outputs[fileName]),
                }))

            this.emitFile({
                type: 'asset',
                fileName: 'asset-manifest.json',
                source: `${JSON.stringify({ gitCommit: appBuildInfo.gitCommit, files }, null, 2)}\n`,
            })
        },
    }
}

// zh-CN is the default locale and the fallback of the other two, so its core
// messages load on every visit: ask for them with the entry instead of after it.
function preloadDefaultLocalePlugin(): Plugin {
    return {
        name: 'haruki-preload-default-locale',
        transformIndexHtml: {
            order: 'post',
            handler(_html, { bundle }) {
                const core = Object.values(bundle ?? {}).find((output) =>
                    output.type === 'chunk' && output.facadeModuleId?.endsWith('/messages/zh-CN/zh-CN-core.ts'))
                return core
                    ? [{ tag: 'link', attrs: { rel: 'modulepreload', crossorigin: true, href: `/${core.fileName}` }, injectTo: 'head' }]
                    : []
            },
        },
    }
}

function buildInfoPlugin(): Plugin {
    return {
        name: 'haruki-build-info',
        generateBundle() {
            this.emitFile({
                type: 'asset',
                fileName: 'build-info.json',
                source: `${JSON.stringify(appBuildInfo, null, 2)}\n`,
            })
        },
    }
}

function normalizeProxyTarget(value: string | undefined) {
    const normalized = value?.trim() ?? ''
    let end = normalized.length
    while (end > 0 && normalized[end - 1] === '/') {
        end -= 1
    }
    return normalized.slice(0, end)
}

function buildTrackerProxy(target: string) {
    return {
        '/event-tracker': {
            target,
            changeOrigin: true,
            ws: true,
            rewrite: (proxyPath: string) => proxyPath.replace(/^\/event-tracker/, ''),
        },
    }
}

// Local stand-in for the Sekai Station API relay: point VITE_SEKAI_STATION_API_URL
// at /sekai-station-api and SEKAI_STATION_PROXY_TARGET at a Mafuyu v2 base such
// as http://127.0.0.1:8888/station/api/v2. Distinct from the /sekai-station page.
function buildSekaiStationProxy(target: string) {
    return {
        '/sekai-station-api': {
            target,
            changeOrigin: true,
            rewrite: (proxyPath: string) => proxyPath.replace(/^\/sekai-station-api/, ''),
        },
    }
}

function buildDevServerConfig(command: string, mode: string, proxy: Record<string, ProxyOptions> | undefined) {
    const localDevServer = resolveLocalDevServer(command, mode)

    if (!localDevServer && !proxy) {
        return undefined
    }

    return {
        ...localDevServer,
        ...(proxy ? { proxy } : {}),
    }
}

export default defineConfig(({ command, mode }) => {
    const env = loadEnv(mode, process.cwd(), '')
    const trackerProxyTarget = normalizeProxyTarget(env.HARUKI_EVENT_TRACKER_PROXY_TARGET)
    const trackerProxy = trackerProxyTarget ? buildTrackerProxy(trackerProxyTarget) : undefined
    const sekaiStationProxyTarget = normalizeProxyTarget(env.SEKAI_STATION_PROXY_TARGET)
    const mergedProxy = {
        ...trackerProxy,
        ...(sekaiStationProxyTarget ? buildSekaiStationProxy(sekaiStationProxyTarget) : {}),
    }
    const devProxy = Object.keys(mergedProxy).length > 0 ? mergedProxy : undefined

    return {
        envPrefix: ['VITE_', 'ENABLE_'],
        plugins: [
            vue(),
            tailwindcss(),
            buildInfoPlugin(),
            assetManifestPlugin(),
            cubismCorePlugin(),
            preloadDefaultLocalePlugin(),
            pageScriptsPlugin(),
            VitePWA({
                includeManifestIcons: false,
                manifest: {
                    name: 'Haruki Toolbox',
                    short_name: 'Haruki',
                    description: 'Project Haruki web toolbox for Project Sekai utilities.',
                    lang: 'zh-CN',
                    start_url: '/',
                    scope: '/',
                    display: 'standalone',
                    background_color: '#f8fafc',
                    theme_color: '#0f172a',
                    categories: ['utilities', 'games'],
                    icons: [
                        {
                            src: '/pwa-192x192.png',
                            sizes: '192x192',
                            type: 'image/png',
                        },
                        {
                            src: '/pwa-512x512.png',
                            sizes: '512x512',
                            type: 'image/png',
                        },
                    ],
                },
                // Custom worker (src/sw.ts): it activates immediately, serves
                // navigations network-first and reloads tabs still running a
                // build from before the update protocol. Registration lives in
                // src/pwa.ts, so nothing is injected into index.html.
                strategies: 'injectManifest',
                srcDir: 'src',
                filename: 'sw.ts',
                injectRegister: false,
                injectManifest: {
                    // Pre-9.9 tabs registered /sw.js as a classic script, and an
                    // update keeps the registration's type: never emit ESM.
                    rollupFormat: 'iife',
                    // Workbox installs precache entries strictly one at a time
                    // (upstream issue #2528), so every entry costs a full
                    // round-trip no matter how fast the connection is. Globbing
                    // the whole build produced ~395 entries / 5.4MB, and a real
                    // release renames ~170 of the content-hashed chunks — that
                    // serial queue is what made an update take about a minute.
                    // Precache only the navigation shell (the offline fallback
                    // for navigations) and root icons; everything under
                    // /assets/ is content-hashed and cached at runtime.
                    // manifest.webmanifest is injected by vite-plugin-pwa itself.
                    globPatterns: ['index.html', '*.{ico,png,svg}'],
                    maximumFileSizeToCacheInBytes: 12 * 1024 * 1024,
                },
                devOptions: {
                    enabled: false,
                },
            }),
            // Its floating button would lie over what the browser tests press.
            command === 'serve' && mode !== 'e2e' ? vueDevTools() : null,
        ].filter(Boolean),
        define: {
            __APP_VERSION__: JSON.stringify(appBuildInfo.version),
            __APP_GIT_COMMIT__: JSON.stringify(appBuildInfo.gitCommit),
            __APP_BUILD_TIME__: JSON.stringify(appBuildInfo.buildTime),
        },
        resolve: {
            alias: {
                '@': path.resolve(import.meta.dirname, './src'),
            },
        },
        server: buildDevServerConfig(command, mode, devProxy),
        preview: devProxy
            ? { proxy: devProxy }
            : undefined,
        build: {
            rolldownOptions: {
                checks: {
                    pluginTimings: false,
                },
                output: {
                    codeSplitting: { groups: chunkGroups },
                    // An entries-aware group names its chunks after every page
                    // that shares them; the group's own name is enough.
                    chunkFileNames: ({ name }) => `assets/${name.split('~')[0]}-[hash].js`,
                },
            },
        },
    }
})
