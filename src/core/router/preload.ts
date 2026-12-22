import { loadRouteLocation, type Router } from "vue-router"

/**
 * Starts downloading the chunks of the page the browser was opened on while
 * the session and the locale are still loading; the router asks for them only
 * after mount. The first navigation then reuses the same module loads.
 *
 * Pages the guard may turn away from are left alone, so their chunks do not
 * compete with those of the page the visitor ends up on: one that needs an
 * account while nobody is signed in, and the admin area, which waits for the
 * role and the second factor. A failed load is not reported here: the
 * navigation runs into it again and has the chunk-load recovery behind it.
 */
export function preloadInitialRoute(router: Router, isLoggedIn: boolean) {
    const { pathname, search, hash } = window.location
    const target = router.resolve(`${pathname}${search}${hash}`)
    const mayBeTurnedAway = target.matched.some(({ meta }) =>
        meta.requiresAdmin || meta.requiresSuperAdmin || (meta.requiresAuth && !isLoggedIn)
    )
    if (mayBeTurnedAway) {
        return
    }
    void loadRouteLocation(target).catch(() => undefined)
}
