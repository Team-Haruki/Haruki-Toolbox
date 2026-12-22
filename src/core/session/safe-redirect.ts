// Base for checking that a path stays on whatever origin serves the app.
const PATH_CHECK_ORIGIN = "https://redirect.invalid"

/**
 * Accepts an in-app redirect target (the `?redirect` query and everything
 * derived from it) only when it is a path on the current origin; null
 * otherwise. A leading "/" is not enough: the URL parser drops tabs and
 * newlines and reads "\" as "/", so `/\evil.example` and
 * `/<TAB>/evil.example` would still leave the site.
 */
export function resolveSafeRedirectTarget(value: unknown): string | null {
  if (typeof value !== "string") {
    return null
  }

  const path = value.trim()
  if (!path.startsWith("/") || path.startsWith("//")) {
    return null
  }

  try {
    const url = new URL(path, PATH_CHECK_ORIGIN)
    if (url.origin !== PATH_CHECK_ORIGIN || url.pathname.startsWith("//")) {
      return null
    }
  } catch {
    return null
  }

  return path
}
