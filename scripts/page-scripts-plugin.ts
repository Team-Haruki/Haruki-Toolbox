import type { Plugin, Rolldown } from 'vite'

/**
 * Public pages people open directly, with the view each one shows. Ids are
 * digits, so that `/cards/box` is not taken for a card. Pages with a guard are
 * missing on purpose: nobody knows yet whether the visitor may see them.
 */
export const DIRECTLY_OPENED_PAGES: readonly { path: string; view: string }[] = [
    { path: '/', view: 'src/modules/home/views/Home.vue' },
    { path: '/cards', view: 'src/modules/cards/views/CardList.vue' },
    { path: '/cards/:id', view: 'src/modules/cards/views/CardDetail.vue' },
    { path: '/music', view: 'src/modules/music-library/views/MusicList.vue' },
    { path: '/music/:id', view: 'src/modules/music-library/views/MusicDetail.vue' },
    { path: '/events', view: 'src/modules/events/views/EventList.vue' },
    { path: '/events/:id', view: 'src/modules/events/views/EventDetail.vue' },
    { path: '/gachas', view: 'src/modules/gachas/views/GachaList.vue' },
    { path: '/gachas/:id', view: 'src/modules/gachas/views/GachaDetail.vue' },
    { path: '/rank-border', view: 'src/modules/rank-border/views/RankBorder.vue' },
    { path: '/pt-calculator', view: 'src/modules/tools/views/PointCalculator.vue' },
    { path: '/upload-data', view: 'src/modules/tools/views/UploadData.vue' },
    { path: '/user/login', view: 'src/modules/auth/views/Login.vue' },
]

type PageScripts = { path: string; files: readonly string[] }

function collectStaticImports(bundle: Rolldown.OutputBundle, fileName: string, found = new Set<string>()): Set<string> {
    const output = bundle[fileName]
    if (output?.type === 'chunk' && !found.has(fileName)) {
        found.add(fileName)
        output.imports.forEach((imported) => collectStaticImports(bundle, imported, found))
    }
    return found
}

/** What each page loads on top of the entry, the page's own chunk first. */
export function collectPageScripts(bundle: Rolldown.OutputBundle, pages = DIRECTLY_OPENED_PAGES): PageScripts[] {
    const chunks = Object.values(bundle).filter((output) => output.type === 'chunk')
    const entry = new Set(chunks.filter((chunk) => chunk.isEntry)
        .flatMap((chunk) => [...collectStaticImports(bundle, chunk.fileName)]))
    return pages.map(({ path, view }) => {
        const page = chunks.find((chunk) => chunk.isDynamicEntry && chunk.facadeModuleId?.endsWith(`/${view}`))
        if (!page) {
            throw new Error(`No chunk for ${view}, which index.html loads on ${path}`)
        }
        return { path, files: [...collectStaticImports(bundle, page.fileName)].filter((file) => !entry.has(file)) }
    })
}

const TABLE_ID = 'page-scripts'

/**
 * Every file name once, and per page the pattern of its path and the numbers
 * of its files. Data, not a script: it changes with every build, and the
 * content policy of the hosts can only name a script that stays the same.
 */
export function renderPageScriptsTable(pages: readonly PageScripts[]): string {
    const files = [...new Set(pages.flatMap((page) => page.files))]
    return JSON.stringify({
        files,
        pages: pages.map((page) => [
            `^${page.path.replace(/:id/g, '\\d+').replace(/\/$/, '')}/?$`,
            page.files.map((file) => files.indexOf(file)),
        ]),
    }).replaceAll('<', '\\u003c')
}

/** The inline script that asks for the scripts of the page being opened. A change to it needs a new hash in the hosts' policy. */
export const PAGE_SCRIPTS_LOADER = `(function(){`
    + `var table=JSON.parse(document.getElementById('${TABLE_ID}').textContent);`
    + `table.pages.some(function(page){`
    + `if(!new RegExp(page[0]).test(location.pathname))return false;`
    + `page[1].forEach(function(index){`
    + `var link=document.createElement('link');`
    + `link.rel='modulepreload';link.crossOrigin='';link.href='/'+table.files[index];`
    + `document.head.appendChild(link)});`
    + `return true})`
    + `})()`

/**
 * Every page gets the same index.html, so a page's own scripts would only be
 * asked for once the entry has run. This lets the document ask for them, right
 * behind the entry's.
 */
export function pageScriptsPlugin(): Plugin {
    return {
        name: 'haruki-page-scripts',
        transformIndexHtml: {
            order: 'post',
            handler(_html, { bundle }) {
                return bundle
                    ? [
                        {
                            tag: 'script',
                            attrs: { type: 'application/json', id: TABLE_ID },
                            children: renderPageScriptsTable(collectPageScripts(bundle)),
                            injectTo: 'head-prepend',
                        },
                        { tag: 'script', children: PAGE_SCRIPTS_LOADER, injectTo: 'head-prepend' },
                    ]
                    : []
            },
        },
    }
}
