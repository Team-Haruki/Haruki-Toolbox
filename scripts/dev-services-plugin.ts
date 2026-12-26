import type { IncomingMessage, ServerResponse } from 'node:http'
import type { Plugin, ProxyOptions } from 'vite'

/**
 * Lets `bun run dev` use the deployed services from http://localhost:5173.
 *
 * They only know the site's own address: the identity service refuses any other
 * return target and the API any other origin. So the page talks to the dev
 * server alone, which passes the calls on under the site's address and
 * translates the answers back. Real sessions go through here: it answers
 * nobody but the page itself and never logs a cookie or a body.
 */
export interface DevServices {
    /** The address of the deployed site, which the services accept. */
    site: string
    /** The identity service (Ory Kratos): /self-service/* and /sessions*. */
    auth: string
    /** Path prefix → API host. */
    apis: Readonly<Record<string, string>>
}

const IDENTITY_PATH = /^\/(?:self-service|sessions)(?:[/?]|$)/
const ANSWER_TIMEOUT_MS = 30_000
const PASSED_HEADERS = ['accept', 'accept-language', 'content-type', 'cookie', 'user-agent'] as const

function replaceOrigin(text: string, from: string, to: string): string {
    return text.replaceAll(from, to).replaceAll(encodeURIComponent(from), encodeURIComponent(to))
}

/** A cookie of the deployed host as one of http://localhost. */
export function localCookie(cookie: string): string {
    return cookie
        .replace(/;\s*Domain=[^;]*/i, '')
        .replace(/;\s*Secure(?=\s*(?:;|$))/i, '')
        // Browsers drop SameSite=None without Secure.
        .replace(/;\s*SameSite=None/i, '; SameSite=Lax')
}

/**
 * Whether the page itself asks. The services get the site's origin whoever
 * asks, so their own check cannot stop another page open in this browser.
 */
export function isOwnRequest(headers: IncomingMessage['headers'], localOrigin: string): boolean {
    const site = headers['sec-fetch-site']
    return (headers.origin === undefined || headers.origin === localOrigin)
        && (site === undefined || site === 'same-origin' || site === 'none')
}

async function readBody(req: IncomingMessage): Promise<string> {
    const chunks: Buffer[] = []
    for await (const chunk of req) {
        chunks.push(chunk as Buffer)
    }
    return Buffer.concat(chunks).toString('utf8')
}

/** Answers a request for the identity service; the caller has checked the path. */
export async function forwardToIdentityService(
    req: IncomingMessage,
    res: ServerResponse,
    services: DevServices,
    localOrigin: string,
): Promise<void> {
    const headers = new Headers({ referer: `${services.site}/` })
    for (const name of PASSED_HEADERS) {
        const value = req.headers[name]
        if (value) {
            headers.set(name, value)
        }
    }
    if (req.headers.origin) {
        headers.set('origin', services.site)
    }

    const hasBody = req.method !== 'GET' && req.method !== 'HEAD'
    const answer = await fetch(services.auth + replaceOrigin(req.url ?? '/', localOrigin, services.site), {
        method: req.method,
        headers,
        redirect: 'manual',
        signal: AbortSignal.timeout(ANSWER_TIMEOUT_MS),
        // As it is: no form sends an address, and a password may look like one.
        body: hasBody ? await readBody(req) : undefined,
    })

    const toLocal = (text: string) =>
        replaceOrigin(replaceOrigin(text, services.auth, localOrigin), services.site, localOrigin)
    res.statusCode = answer.status
    for (const name of ['content-type', 'cache-control', 'retry-after']) {
        const value = answer.headers.get(name)
        if (value) {
            res.setHeader(name, value)
        }
    }
    const location = answer.headers.get('location')
    if (location) {
        res.setHeader('location', toLocal(location))
    }
    const cookies = answer.headers.getSetCookie().map(localCookie)
    if (cookies.length > 0) {
        res.setHeader('set-cookie', cookies)
    }
    res.end(toLocal(await answer.text()))
}

/** The API and its WebSockets: passed on as they are, but for the origin and the cookies. */
function buildApiProxy(prefix: string, target: string, services: DevServices, localOrigin: string): ProxyOptions {
    return {
        target,
        changeOrigin: true,
        ws: true,
        cookieDomainRewrite: '',
        headers: { origin: services.site, referer: `${services.site}/` },
        rewrite: (path) => path.slice(prefix.length),
        bypass: (req) => isOwnRequest(req.headers, localOrigin) ? undefined : false,
        configure: (proxy) => {
            proxy.on('proxyRes', (answer) => {
                const cookies = answer.headers['set-cookie']
                if (cookies) {
                    answer.headers['set-cookie'] = cookies.map(localCookie)
                }
            })
        },
    }
}

export function devServicesPlugin(services: DevServices, port: number): Plugin {
    const localOrigin = `http://localhost:${port}`
    return {
        name: 'haruki-dev-services',
        apply: 'serve',
        config: () => ({
            server: {
                // This machine only: a signed-in dev server must not be on the network.
                host: 'localhost',
                port,
                strictPort: true,
                proxy: Object.fromEntries(Object.entries(services.apis)
                    .map(([prefix, target]) => [prefix, buildApiProxy(prefix, target, services, localOrigin)])),
            },
        }),
        configureServer(server) {
            server.middlewares.use((req, res, next) => {
                if (!IDENTITY_PATH.test(req.url ?? '')) {
                    next()
                    return
                }
                if (!isOwnRequest(req.headers, localOrigin)) {
                    res.statusCode = 403
                    res.end()
                    return
                }
                forwardToIdentityService(req, res, services, localOrigin).catch(() => {
                    server.config.logger.error(`The identity service did not answer ${(req.url ?? '').split('?')[0]}`)
                    res.statusCode = 502
                    res.end()
                })
            })
        },
    }
}
