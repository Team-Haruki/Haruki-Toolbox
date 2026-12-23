import { createRouter, createWebHistory } from "vue-router"
import { webRoutes } from "@/modules/web/routes"
import { setupRouteGuards } from "@/core/router/guards"
import { isPickOnSamePage } from "./scroll"
import { recordScrollMemoryArrival } from "@/lib/scroll-memory"

declare module 'vue-router' {
    interface RouteMeta {
        title?: string
        titleKey?: string
        requiresAuth?: boolean
        requiresAdmin?: boolean
        requiresSuperAdmin?: boolean
        guestOnly?: boolean
        /**
         * The page is open to everybody but is about the session itself
         * (sign out, an app's sign-in request): it opens once the session is
         * known, or after the guard's cap. Pages with a sign-in guard wait anyway.
         */
        waitsForSession?: boolean
        /**
         * The page restores its own scroll position once its data has
         * rendered (see useCatalogScrollMemory); the router must not scroll.
         */
        scrollMemory?: boolean
        /**
         * The page writes its state into the query as the user picks things;
         * the router leaves the scroll position alone then. A list of keys
         * limits that to them, for a page that also links to itself.
         */
        keepsScrollOnQueryChange?: true | readonly string[]
        /** The page downloads the catalog region's master data as it opens; the start-up asks for it ahead (see preload.ts). */
        masterData?: boolean
        /** `/settings` renders the home page and opens the settings dialog on arrival. */
        openSettings?: boolean
    }
}

// The page-fade transition is out-in with a 150ms enter; by then the new
// view is mounted and tall enough for a saved position to apply.
const PAGE_TRANSITION_SETTLE_MS = 200

const router = createRouter({
    history: createWebHistory(),
    routes: webRoutes,
    scrollBehavior(to, from, savedPosition) {
        if (to.meta.scrollMemory && to.path !== from.path && !to.hash) {
            // Restoring onto a not-yet-rendered list lands on a skeleton that
            // is shorter than the final content; the page restores itself.
            recordScrollMemoryArrival(savedPosition != null)
            return savedPosition ? false : { top: 0 }
        }
        if (savedPosition) {
            // Back/forward: the outgoing view is still mounted (out-in page
            // fade) when this hook runs, so an immediate restore clamps to
            // that page's height. Wait for the new view to mount first.
            return new Promise((resolve) => {
                window.setTimeout(() => resolve({ ...savedPosition, behavior: "instant" }), PAGE_TRANSITION_SETTLE_MS)
            })
        }
        if (isPickOnSamePage(to, from)) {
            // Filters, sort, page and the like, written with router.replace,
            // keep the reader where they are; a list scrolls to its own
            // results anchor when it matters.
            // Other pages keep the historical scroll-to-top behaviour.
            return false
        }
        if (to.hash) {
            // The routed view mounts behind a 150ms page-fade transition, so
            // the anchor target doesn't exist yet when this hook runs. The
            // top offset matches the anchors' scroll-mt-24.
            return new Promise((resolve) => {
                window.setTimeout(() => resolve({ el: to.hash, top: 96, behavior: "smooth" }), 250)
            })
        }
        // Instant: a smooth scroll would visibly travel while the page fades.
        return { top: 0, behavior: "instant" }
    },
})

setupRouteGuards(router)

export default router;
