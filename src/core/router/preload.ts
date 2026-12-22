import { loadRouteLocation, type Router } from "vue-router"
import { isSekaiRegion } from "@/lib/sekai-region"
import { createLogger } from "@/lib/logger"
import { postSekaiDataWorkerRequest } from "@/shared/sekai/update-client"
import type { SekaiRegion } from "@/types"

function resolveOpenedPage(router: Router) {
    const { pathname, search, hash } = window.location
    return router.resolve(`${pathname}${search}${hash}`)
}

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
    const target = resolveOpenedPage(router)
    const mayBeTurnedAway = target.matched.some(({ meta }) =>
        meta.requiresAdmin || meta.requiresSuperAdmin || (meta.requiresAuth && !isLoggedIn)
    )
    if (mayBeTurnedAway) {
        return
    }
    void loadRouteLocation(target).catch(() => undefined)
}

/**
 * Starts the worker that fetches master data, and its look at the current
 * version, while the page's own code is still on its way. `region` is the one
 * the page is expected to show; a wrong guess costs that one small request.
 */
export function prepareMasterData(router: Router, region: SekaiRegion) {
    const target = resolveOpenedPage(router)
    if (!target.meta.masterData) {
        return
    }
    const linked = target.query.region
    try {
        postSekaiDataWorkerRequest({ type: "prepare-region", region: isSekaiRegion(linked) ? linked : region })
    } catch (error) {
        createLogger("boot").warn("The master data worker did not start", error)
    }
}
