import type { Router } from "vue-router"

/** Google Analytics 4 property of the site (the gtag.js loader is in index.html). */
export const GA_MEASUREMENT_ID = "G-3VHNZT3G3P"

/** Google's own opt-out: while this window property is true, gtag sends nothing for the site. */
export const GA_DISABLE_KEY = `ga-disable-${GA_MEASUREMENT_ID}`

/** Parameters that give access to something: device codes, one-time codes, credentials; plus every Hydra challenge. */
const SECRET_PARAMS = new Set(["user_code", "code", "state", "credential"])

type AnalyticsWindow = Window & { gtag?: (...args: unknown[]) => void; [GA_DISABLE_KEY]?: boolean }

function parseUrl(value: string, base?: URL): URL | null {
  try {
    return new URL(value, base)
  } catch {
    return null
  }
}

function carriesSecret(url: URL): boolean {
  return [...url.searchParams].some(([name, value]) => {
    if (SECRET_PARAMS.has(name) || name.endsWith("_challenge")) return true
    // Sign-in pages carry the page they return to, with its own parameters.
    const target = /^(?:\/|https?:)/.test(value) ? parseUrl(value, url) : null
    return target !== null && carriesSecret(target)
  })
}

/** Addresses analytics must not see: those with a secret, and the admin area with other people's ids. */
export function isPrivateAddress(href: string): boolean {
  const url = parseUrl(href)
  return url !== null && (url.pathname.startsWith("/admin") || carriesSecret(url))
}

/** The address a page view is reported with: the path and campaign tags, nothing else of the query. */
export function toReportedAddress(href: string): string {
  const url = parseUrl(href)
  if (!url) return ""
  for (const name of [...url.searchParams.keys()]) {
    if (!name.startsWith("utm_")) url.searchParams.delete(name)
  }
  url.hash = ""
  return url.toString()
}

/**
 * Tells gtag which address its next events belong to. gtag also reports in-app
 * navigations by itself, with the full address and the one before it, so a
 * private address switches it off for the rest of this document.
 */
function reportAddress(view: AnalyticsWindow, href: string) {
  if (isPrivateAddress(href)) {
    view[GA_DISABLE_KEY] = true
  } else {
    view.gtag?.("set", { page_location: toReportedAddress(href) })
  }
}

/** Sends the GA config, and so the first page view. */
export function configureAnalytics(view: AnalyticsWindow = window): void {
  reportAddress(view, view.location.href)
  view.gtag?.("set", { page_referrer: toReportedAddress(view.document.referrer) })
  view.gtag?.("config", GA_MEASUREMENT_ID)
}

/** Follows the router; each address is judged before the browser shows it. */
export function followRouterInAnalytics(router: Router, view: AnalyticsWindow = window): void {
  router.beforeResolve((to) => reportAddress(view, new URL(router.resolve(to).href, view.location.href).href))
}
