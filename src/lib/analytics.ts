import { nextTick } from "vue"
import type { RouteLocationNormalized, Router } from "vue-router"

/** Google Analytics 4 property of the site. */
export const GA_MEASUREMENT_ID = "G-3VHNZT3G3P"

/**
 * The pages whose visits are counted, by route pattern. Everything else sends
 * nothing: the account, sign-in, consent, device, ticket and admin pages carry
 * codes, ids or search text in their address. A new page stays out until it is
 * added here.
 */
export const REPORTED_ROUTES: ReadonlySet<string> = new Set([
  "/",
  "/about",
  "/cards",
  "/cards/:cardId",
  "/cards/box",
  "/client-config-generator",
  "/costumes",
  "/deck-recommend",
  "/event-planner",
  "/events",
  "/events/:eventId",
  "/events/records",
  "/friend-groups",
  "/friend-links",
  "/gachas",
  "/gachas/:gachaId",
  "/haruki-bot-neo",
  "/music",
  "/music/:musicId",
  "/music/playlists",
  "/music/progress",
  "/privacy",
  "/profile/me",
  "/pt-calculator",
  "/rank-border",
  "/rank-border/detail",
  "/sekai-station",
  "/sponsors",
  "/story",
  "/tos",
  "/training/area",
  "/training/bonds",
  "/training/challenge",
  "/training/leader",
  "/training/missions",
  "/training/power",
  "/upload-data",
])

/** Which view of a page was opened, and where a shared link came from. No other parameter is reported. */
const REPORTED_PARAMS = ["tab", "type", "utm_source", "utm_medium", "utm_campaign"]
/** A keyword; anything longer or with other characters in it could be somebody's text. */
const KEYWORD = /^[\w-]{1,32}$/

/** A game-data id; anything else in its place is not reported. */
const MASTER_ID = /^\d{1,9}$/

/** The address of a visit as analytics may record it, or null for a page that is not counted. */
export function reportedPagePath(route: Pick<RouteLocationNormalized, "matched" | "params" | "query">): string | null {
  const pattern = route.matched.at(-1)?.path
  if (pattern === undefined || !REPORTED_ROUTES.has(pattern)) {
    return null
  }

  const path = pattern.replace(/:(\w+)/g, (placeholder, name: string) => {
    const value = route.params[name]
    return typeof value === "string" && MASTER_ID.test(value) ? value : placeholder
  })
  const query = new URLSearchParams()
  for (const name of REPORTED_PARAMS) {
    const value = route.query[name]
    if (typeof value === "string" && KEYWORD.test(value)) {
      query.set(name, value)
    }
  }
  return query.size > 0 ? `${path}?${query}` : path
}

const DISABLED_FLAG = `ga-disable-${GA_MEASUREMENT_ID}` as const

type AnalyticsWindow = Window & {
  dataLayer?: unknown[]
  [DISABLED_FLAG]?: boolean
}

type Gtag = (...command: unknown[]) => void

function createGtag(view: AnalyticsWindow): Gtag {
  const queue = view.dataLayer ??= []
  return function gtag() {
    // gtag.js takes only an Arguments object for a command, not an array.
    // eslint-disable-next-line prefer-rest-params
    queue.push(arguments)
  }
}

function loadTag(view: AnalyticsWindow) {
  const script = view.document.createElement("script")
  script.async = true
  script.src = `https://www.googletagmanager.com/gtag/js?id=${GA_MEASUREMENT_ID}`
  view.document.head.append(script)
}

/** Where the first page was opened from: another site as the browser names it, a page of this one by the same rule as a visit. */
function reportedReferrer(router: Router, view: Window): string {
  const { referrer } = view.document
  if (!referrer.startsWith(`${view.location.origin}/`)) {
    return referrer
  }
  const path = reportedPagePath(router.resolve(referrer.slice(view.location.origin.length)))
  return path === null ? view.location.origin : `${view.location.origin}${path}`
}

/**
 * Counts page visits. The tag is loaded with the first page that is counted,
 * so not at all for somebody who only opens the admin area, and it is switched
 * off on the pages that are not: once loaded it also listens for scrolling,
 * outbound links and address changes by itself.
 */
export function installAnalytics(router: Router, view: AnalyticsWindow = window, enabled: boolean = import.meta.env.PROD) {
  if (!enabled) {
    return
  }

  let gtag: Gtag | null = null
  let previous: string | null = null

  // Before the address changes: the tag watches that itself.
  router.beforeResolve((to) => {
    if (reportedPagePath(to) === null) {
      view[DISABLED_FLAG] = true
    }
  })
  router.afterEach((to, from, failure) => {
    if (failure || (to.path === from.path && from.matched.length > 0)) {
      return
    }
    const path = reportedPagePath(to)
    if (path === null) {
      return
    }

    const page = {
      page_location: `${view.location.origin}${path}`,
      page_referrer: previous ?? reportedReferrer(router, view),
    }
    previous = page.page_location
    view[DISABLED_FLAG] = false
    if (!gtag) {
      gtag = createGtag(view)
      gtag("js", new Date())
      // Set first: whatever the tag sends by itself uses this address too.
      gtag("set", page)
      gtag("config", GA_MEASUREMENT_ID, { send_page_view: false })
      loadTag(view)
    } else {
      gtag("set", page)
    }
    const send = gtag
    // The layout writes the title of the new page with its next update.
    void nextTick(() => send("event", "page_view", { ...page, page_title: view.document.title }))
  })
}
