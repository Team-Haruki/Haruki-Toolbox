import { nextTick } from "vue"
import type { RouteLocationNormalized, Router } from "vue-router"
import { openBrowserStorage, type StateStorage } from "@/lib/browser-storage"
import { asRecord } from "@/lib/record-utils"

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

const COLLECT_URL = "https://www.google-analytics.com/g/collect"
/** The names under which Google's own means of opting out leave their mark in the page. */
const DISABLED_FLAG = `ga-disable-${GA_MEASUREMENT_ID}` as const
const VISITOR_KEY = "haruki:analytics:visitor"
/** Analytics counts a new session after half an hour without a visit. */
const SESSION_PAUSE_MS = 30 * 60_000
const SEND_TIMEOUT_MS = 10_000

type AnalyticsWindow = Window & {
  readonly [DISABLED_FLAG]?: boolean
  readonly _gaUserPrefs?: { ioo?: () => boolean }
}

function isOptedOut(view: AnalyticsWindow) {
  return view[DISABLED_FLAG] === true || view._gaUserPrefs?.ioo?.() === true
}

type Visitor = {
  /** A random number and the time of the first visit; says nothing about the account. */
  id: string
  /** Start of the session in seconds, which is also its name. */
  session: number
  sessionCount: number
  lastVisit: number
}

function readVisitor(storage: StateStorage): Visitor | null {
  try {
    const { id, session, sessionCount, lastVisit } = asRecord(JSON.parse(storage.getItem(VISITOR_KEY) ?? "null")) ?? {}
    return typeof id === "string" && /^\d+\.\d+$/.test(id) && [session, sessionCount, lastVisit].every(Number.isFinite)
      ? { id, session, sessionCount, lastVisit } as Visitor
      : null
  } catch {
    return null
  }
}

/** The id Google's tag, which the site loaded until 9.59, kept in a cookie; without it every regular would count as new. */
function takeOverTagCookies(document: Document): string | undefined {
  const names = document.cookie.split("; ").filter((cookie) => /^_ga(?:_\w+)?=/.test(cookie))
  const id = /^_ga=GA\d\.\d\.(\d+\.\d+)$/.exec(names.find((cookie) => cookie.startsWith("_ga=")) ?? "")?.[1]
  const { hostname } = document.location
  for (const cookie of names) {
    // It set them for the widest domain the browser let it.
    document.cookie = `${cookie.split("=")[0]}=; path=/; max-age=0; domain=${hostname.split(".").slice(-2).join(".")}`
  }
  return id
}

type Visit = {
  page_location: string
  page_referrer: string
  page_title: string
}

/**
 * Sends one visit in the form Google's own tag uses (`v=2`), with only what is
 * listed here. The form is not documented; compare it with the tag's requests
 * when the numbers look wrong.
 */
function createSender(view: AnalyticsWindow) {
  const storage = openBrowserStorage("localStorage")
  const pageId = String(Math.floor(Math.random() * 2 ** 31))
  let sent = 0
  let last: Visitor | null = null
  let cookieId = takeOverTagCookies(view.document)

  return function send(visit: Visit) {
    const now = Date.now()
    const seconds = Math.floor(now / 1000)
    const stored = readVisitor(storage)
    // Another tab may have written a newer one; a storage that is full still holds an old one.
    const known = last !== null && (stored === null || stored.lastVisit < last.lastVisit) ? last : stored
    const continues = known !== null && now - known.lastVisit < SESSION_PAUSE_MS
    const visitor: Visitor = {
      id: known?.id ?? cookieId ?? `${Math.floor(Math.random() * 2 ** 31)}.${seconds}`,
      session: continues ? known.session : seconds,
      sessionCount: (known?.sessionCount ?? 0) + (continues ? 0 : 1),
      lastVisit: now,
    }
    const isFirstVisit = known === null && cookieId === undefined
    cookieId = undefined
    last = visitor
    try {
      storage.setItem(VISITOR_KEY, JSON.stringify(visitor))
    } catch {
      // Storage is full: remembered for as long as the page.
    }

    const query = new URLSearchParams({
      v: "2",
      tid: GA_MEASUREMENT_ID,
      _p: pageId,
      cid: visitor.id,
      sr: `${view.screen.width}x${view.screen.height}`,
      ul: view.navigator.language.toLowerCase(),
      _s: String(++sent),
      dl: visit.page_location,
      dr: visit.page_referrer,
      dt: visit.page_title,
      sid: String(visitor.session),
      sct: String(visitor.sessionCount),
      // A session counts as engaged from its second page on.
      seg: continues ? "1" : "0",
      en: "page_view",
      ...(isFirstVisit ? { _fv: "1" } : {}),
      ...(continues ? {} : { _nsi: "1", _ss: "1" }),
    })
    // Blocked or offline, the visit is lost, and nobody needs to know.
    view.fetch(`${COLLECT_URL}?${query}`, {
      method: "POST",
      mode: "no-cors",
      credentials: "omit",
      keepalive: true,
      signal: AbortSignal.timeout(SEND_TIMEOUT_MS),
    }).catch(() => undefined)
  }
}

/** Where the first page was opened from: another site without the page, a page of this one by the same rule as a visit. */
function reportedReferrer(router: Router, view: Window): string {
  const { referrer } = view.document
  if (!referrer) {
    return ""
  }
  if (!referrer.startsWith(`${view.location.origin}/`)) {
    const { protocol, host } = new URL(referrer)
    return `${protocol}//${host}/`
  }
  const path = reportedPagePath(router.resolve(referrer.slice(view.location.origin.length)))
  return path === null ? view.location.origin : `${view.location.origin}${path}`
}

/**
 * Counts page visits. Google's script is not loaded: it reports by itself, from
 * the address bar, and would run with everything the page can do.
 */
export function installAnalytics(router: Router, view: AnalyticsWindow = window, enabled: boolean = import.meta.env.PROD) {
  if (!enabled) {
    return
  }

  let send: ReturnType<typeof createSender> | null = null
  let previous: string | null = null

  router.afterEach((to, from, failure) => {
    if (failure || (to.path === from.path && from.matched.length > 0)) {
      return
    }
    const path = reportedPagePath(to)
    if (path === null || isOptedOut(view)) {
      return
    }

    const page_location = `${view.location.origin}${path}`
    const page_referrer = previous ?? reportedReferrer(router, view)
    previous = page_location
    // The layout writes the title of the new page with its next update.
    void nextTick(() => {
      send ??= createSender(view)
      send({ page_location, page_referrer, page_title: view.document.title })
    })
  })
}
