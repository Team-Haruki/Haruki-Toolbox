import { readFileSync } from 'node:fs'

export const REPORTED_POLICY = 'Content-Security-Policy-Report-Only'

type HostSettings = { headers: { headers: { key: string, value: string }[] }[] }

/**
 * The policy the hosts send with every page (`edgeone.json`), for a test
 * server whose backends are all at `backend`. The browser tests fail when a
 * page asks for something the policy does not name.
 */
export function contentPolicyForTests(backend: string): string {
    const settings = JSON.parse(readFileSync(new URL('../edgeone.json', import.meta.url), 'utf8')) as HostSettings
    const policy = settings.headers.flatMap((rule) => rule.headers).find(({ key }) => key === REPORTED_POLICY)
    if (!policy) {
        throw new Error(`edgeone.json has no ${REPORTED_POLICY}`)
    }
    return policy.value
        .replaceAll('https://toolbox-auth.haruki.seiunx.com', backend)
        .replace('connect-src', `connect-src ${backend} ${backend.replace(/^http/, 'ws')}`)
}
