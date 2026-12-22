export function encodePathSegment(value: string | number): string {
    return encodeURIComponent(String(value))
}

/**
 * OAuth challenges and grants, admin passwords and transfer codes: nothing of
 * these passes the CDN, as the privacy policy says.
 */
const DIRECT_ONLY_PATH = /^\/api\/(?:oauth2|admin|inherit|user\/[^/]+\/oauth2)\//

/** True when an API path must use the direct host, whichever endpoint the person selected. */
export function isDirectOnlyPath(path: string): boolean {
    return DIRECT_ONLY_PATH.test(path)
}
