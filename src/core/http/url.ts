export function encodePathSegment(value: string | number): string {
    return encodeURIComponent(String(value))
}

/**
 * OAuth challenges and grants, admin passwords, transfer codes, the address of
 * a recovery mail and the code that confirms an address: nothing of these passes
 * the CDN, as the privacy policy says (it names signed-in requests and uploads only).
 */
const DIRECT_ONLY_PATH = /^\/api\/(?:oauth2|admin|inherit|user\/reset-password|user\/me\/email-verification|user\/[^/]+\/oauth2)\//

/** True when an API path must use the direct host, whichever endpoint the person selected. */
export function isDirectOnlyPath(path: string): boolean {
    return DIRECT_ONLY_PATH.test(path)
}
