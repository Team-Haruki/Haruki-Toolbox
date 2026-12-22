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
/** How often a visit is offered again to a tag that is still starting. */
const RETRIES = 10
const RETRY_DELAY_MS = 300

type AnalyticsWindow = Window & {
  dataLayer?: unknown[]
  readonly [DISABLED_FLAG]?: boolean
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

function loadTag(view: AnalyticsWindow, onLoad: () => void) {
  const script = view.document.createElement("script")
  script.async = true
  script.src = `https://www.googletagmanager.com/gtag/js?id=${GA_MEASUREMENT_ID}`
  script.onload = onLoad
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

type Visit = {
  page_location: string
  page_referrer: string
  page_title: string
}

/**
 * Counts page visits. The tag is loaded with the first page that is counted,
 * so not at all for somebody who only opens the admin area.
 *
 * Once loaded, the tag also reports by itself, with what the address bar says:
 * each change of the address together with the previous one, and the text of a
 * `q`. It asks for the disable flag whenever it takes an event, so the flag is
 * up except within the calls made here, and every event of its own is dropped.
 * Shortly after its start it puts events off (it asks the browser for its exact
 * version first), and so past the call: an event it did not ask the flag for
 * will be dropped too, and is offered again.
 */
export function installAnalytics(router: Router, view: AnalyticsWindow = window, enabled: boolean = import.meta.env.PROD) {
  // A flag that is up already is somebody's opt-out.
  if (!enabled || view[DISABLED_FLAG]) {
    return
  }

  let gtag: Gtag | null = null
  let loaded = false
  let previous: string | null = null
  const visits: Visit[] = []

  let sending = false
  let taken = false
  Object.defineProperty(view, DISABLED_FLAG, {
    get() {
      taken = true
      return !sending
    },
  })

  function send(visit: Visit) {
    taken = false
    sending = true
    try {
      gtag?.("event", "page_view", visit)
    } finally {
      sending = false
    }
    return taken
  }

  function sendVisits(retries = RETRIES) {
    while (loaded && visits.length > 0) {
      if (!send(visits[0])) {
        if (retries > 0) {
          setTimeout(sendVisits, RETRY_DELAY_MS, retries - 1)
        }
        return
      }
      visits.shift()
    }
  }

  router.afterEach((to, from, failure) => {
    if (failure || (to.path === from.path && from.matched.length > 0)) {
      return
    }
    const path = reportedPagePath(to)
    if (path === null) {
      return
    }

    const page_location = `${view.location.origin}${path}`
    const page_referrer = previous ?? reportedReferrer(router, view)
    previous = page_location
    if (!gtag) {
      gtag = createGtag(view)
      gtag("js", new Date())
      gtag("config", GA_MEASUREMENT_ID, { send_page_view: false })
      loadTag(view, () => {
        loaded = true
        sendVisits()
      })
    }
    // The layout writes the title of the new page with its next update.
    void nextTick(() => {
      visits.push({ page_location, page_referrer, page_title: view.document.title })
      sendVisits()
    })
  })
}
