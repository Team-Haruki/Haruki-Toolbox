import type { LocationQuery } from "vue-router"

export type ScrollMeta = {
    scrollMemory?: boolean
    keepsScrollOnQueryChange?: true | readonly string[]
}

/**
 * Whether a navigation only writes what the user picked on the page into its
 * query, so the router must leave the scroll position alone. A page that also
 * links to itself (another player's figures) names the keys that are picks;
 * a change of any other key opens at the top.
 */
export function isPickOnSamePage(
    to: { path: string; hash: string; query: LocationQuery; meta: ScrollMeta },
    from: { path: string; query: LocationQuery },
): boolean {
    if (to.path !== from.path || to.hash) {
        return false
    }
    const picks = to.meta.keepsScrollOnQueryChange
    if (to.meta.scrollMemory || picks === true) {
        return true
    }
    if (!picks) {
        return false
    }
    const keys = new Set([...Object.keys(to.query), ...Object.keys(from.query)])
    return [...keys].every((key) => picks.includes(key) || String(to.query[key]) === String(from.query[key]))
}
