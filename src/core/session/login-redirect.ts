import type { RouteLocationNormalized, Router } from "vue-router"
import { resolveSafeRedirectTarget } from "@/core/session/safe-redirect"

interface RedirectToLoginOptions {
    redirect?: string
    reason?: "session-expired"
}

/** Whether the page is only for a signed-in account (the admin area included). */
export function routeNeedsSession(route: Pick<RouteLocationNormalized, "matched">): boolean {
    return route.matched.some(({ meta }) => meta.requiresAuth || meta.requiresAdmin || meta.requiresSuperAdmin)
}

export async function redirectToLogin(
    router: Router,
    options: RedirectToLoginOptions = {}
) {
    if (router.currentRoute.value.name === "user.login" || router.currentRoute.value.path === "/user/login") {
        return
    }

    const redirect = resolveSafeRedirectTarget(options.redirect)

    if (redirect) {
        await router.push({
            name: "user.login",
            query: {
                redirect,
                ...(options.reason ? { reason: options.reason } : {}),
            },
        })
        return
    }

    await router.push({
        name: "user.login",
        query: options.reason ? { reason: options.reason } : {},
    })
}
