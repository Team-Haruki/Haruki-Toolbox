export function encodePathSegment(value: string | number): string {
    return encodeURIComponent(String(value))
}

/** Sign-in challenges, admin passwords and transfer codes: nothing of these passes the CDN. */
const DIRECT_ONLY_PREFIXES = ["/api/oauth2/", "/api/admin/", "/api/inherit/"]

/** True when an API path must use the direct host, whichever endpoint the person selected. */
export function isDirectOnlyPath(path: string): boolean {
    return DIRECT_ONLY_PREFIXES.some((prefix) => path.startsWith(prefix))
}
