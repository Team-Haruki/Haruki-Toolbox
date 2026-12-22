import { createHash } from 'node:crypto'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import type { Plugin } from 'vite'
import { SEKAI_CHINA_ASSET_ROOT, SEKAI_GLOBAL_ASSET_ROOT } from '../src/lib/sekai-image-hosts.ts'
import { CUBISM_CORE, CUBISM_CORE_URL } from '../src/modules/story/engine/cubism-core.ts'

/** Tried in turn; the asset hosts keep a copy, Live2D's own address moves on with each release. */
export const CUBISM_CORE_SOURCES = [
    `${SEKAI_CHINA_ASSET_ROOT}/jp-assets/story-player/v1/lib/live2dcubismcore.min.js`,
    `${SEKAI_GLOBAL_ASSET_ROOT}/jp-assets/story-player/v1/lib/live2dcubismcore.min.js`,
    'https://cubism.live2d.com/sdk-web/cubismcore/live2dcubismcore.min.js',
]

const SOURCE_TIMEOUT_MS = 30_000

const sha256Of = (file: Uint8Array) => createHash('sha256').update(file).digest('hex')

async function download(url: string) {
    const response = await fetch(url, { signal: AbortSignal.timeout(SOURCE_TIMEOUT_MS) })
    if (!response.ok) {
        throw new Error(`HTTP ${response.status}`)
    }
    return new Uint8Array(await response.arrayBuffer())
}

/** The pinned file, from `cacheFile` or the first source that has it; anything else is refused. */
export async function loadCubismCore(
    cacheFile: string,
    fetchFile = download,
    sha256 = CUBISM_CORE.sha256,
): Promise<Uint8Array> {
    const cached = await readFile(cacheFile).catch(() => null)
    if (cached && sha256Of(cached) === sha256) {
        return cached
    }
    const problems: string[] = []
    for (const url of CUBISM_CORE_SOURCES) {
        try {
            const file = await fetchFile(url)
            if (sha256Of(file) !== sha256) {
                throw new Error('another file than the pinned one')
            }
            await mkdir(path.dirname(cacheFile), { recursive: true })
            await writeFile(cacheFile, file)
            return file
        } catch (error) {
            problems.push(`${url}: ${error instanceof Error ? error.message : String(error)}`)
        }
    }
    throw new Error(`No source has Live2D Cubism Core ${CUBISM_CORE.version} (sha256 ${sha256}):\n${problems.join('\n')}`)
}

/** Serves the story player's Cubism Core with the app (see src/modules/story/engine/cubism-core.ts). */
export function cubismCorePlugin(): Plugin {
    let load = () => loadCubismCore('')
    return {
        name: 'haruki-cubism-core',
        configResolved({ root }) {
            load = () => loadCubismCore(path.join(root, 'node_modules/.cache/haruki-toolbox', path.basename(CUBISM_CORE.fileName)))
        },
        async generateBundle() {
            this.emitFile({ type: 'asset', fileName: CUBISM_CORE.fileName, source: await load() })
        },
        configureServer(server) {
            server.middlewares.use(CUBISM_CORE_URL, (_request, response) => {
                load().then((file) => {
                    response.setHeader('Content-Type', 'text/javascript')
                    response.end(file)
                }, (error: Error) => {
                    server.config.logger.error(error.message)
                    response.statusCode = 502
                    response.end()
                })
            })
        },
    }
}
