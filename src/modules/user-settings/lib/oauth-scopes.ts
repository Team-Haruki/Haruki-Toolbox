import { translate } from "@/shared/i18n"

export type OAuthScopeRisk = "identity" | "offline" | "read" | "write"

// `risk` follows the backend's classes (`deviceScopeRisks`).
const SCOPES: Record<string, { labelKey: string; risk: OAuthScopeRisk }> = {
    "user:read": { labelKey: "oauth.scope.userRead", risk: "read" },
    "bindings:read": { labelKey: "oauth.scope.bindingsRead", risk: "read" },
    "game-data:read": { labelKey: "oauth.scope.gameDataRead", risk: "read" },
    "game-data:write": { labelKey: "oauth.scope.gameDataWrite", risk: "write" },
    "station:room:write": { labelKey: "oauth.scope.stationRoomWrite", risk: "write" },
    "openid": { labelKey: "oauth.scope.openid", risk: "identity" },
    "profile": { labelKey: "oauth.scope.profile", risk: "identity" },
    "email": { labelKey: "oauth.scope.email", risk: "identity" },
    "offline_access": { labelKey: "oauth.scope.offlineAccess", risk: "offline" },
}

// Scopes whose name does not say everything: one short second line on the
// consent page. Scopes whose label already says what is granted have none.
const scopeDescriptionKeys: Record<string, string> = {
    "game-data:read": "oauth.scopeDescription.gameDataRead",
    "game-data:write": "oauth.scopeDescription.gameDataWrite",
    "station:room:write": "oauth.scopeDescription.stationRoomWrite",
}

export type OAuthScopeGroup = "read" | "write" | "other"

/** Scopes the toolbox recognises; anything else renders as "other permission". */
export function isKnownScope(scope: string): boolean {
    return Object.hasOwn(SCOPES, scope)
}

export function getScopeLabel(scope: string): string {
    const key = isKnownScope(scope) ? SCOPES[scope]?.labelKey : undefined
    return key ? translate(key) : translate("oauth.scope.unknown", { scope })
}

export function getScopeDescription(scope: string): string | null {
    const key = Object.hasOwn(scopeDescriptionKeys, scope) ? scopeDescriptionKeys[scope] : undefined
    return key ? translate(key) : null
}

/** What a scope lets an app do; an unknown one counts as a write, the most cautious class. */
export function getScopeRisk(scope: string): OAuthScopeRisk {
    return (isKnownScope(scope) ? SCOPES[scope]?.risk : undefined) ?? "write"
}

/**
 * Where a scope sits on the consent page: anything that lets the app change
 * or submit data on the user's behalf is "write"; identity and read-only
 * scopes are "read"; offline access is "other".
 */
export function getScopeGroup(scope: string): OAuthScopeGroup {
    const risk = getScopeRisk(scope)
    if (risk === "write") return "write"
    return risk === "offline" ? "other" : "read"
}

export const OAUTH_SCOPE_GROUP_ORDER: readonly OAuthScopeGroup[] = ["read", "write", "other"]

export function groupScopes(scopes: readonly string[]): Array<{ group: OAuthScopeGroup; scopes: string[] }> {
    const buckets = new Map<OAuthScopeGroup, string[]>()
    for (const scope of scopes) {
        const group = getScopeGroup(scope)
        const bucket = buckets.get(group)
        if (bucket) {
            bucket.push(scope)
        } else {
            buckets.set(group, [scope])
        }
    }
    return OAUTH_SCOPE_GROUP_ORDER
        .filter((group) => buckets.has(group))
        .map((group) => ({ group, scopes: buckets.get(group) ?? [] }))
}
