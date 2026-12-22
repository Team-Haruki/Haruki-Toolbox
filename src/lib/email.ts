// Client-side shape check for an email address, used before a request is sent
// so a typo is reported inline instead of as a backend error. It is lenient on
// purpose: the backend (and the mail provider) remain the source of truth.
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

export function isValidEmail(value: string): boolean {
  const trimmed = value.trim()
  return trimmed.length > 0 && trimmed.length <= 254 && EMAIL_PATTERN.test(trimmed)
}

/**
 * The backend keeps `<user id>@unconfirmed.invalid` for an account whose old
 * address belongs to somebody else by now and whose new one is not verified.
 * It is no address: never show, link or suggest it.
 */
const UNCONFIRMED_EMAIL_DOMAIN = "@unconfirmed.invalid"

/** The address of an account, or "" when it has no confirmed one at the moment. */
export function confirmedEmail(value: string | null | undefined): string {
  const address = value?.trim() ?? ""
  return address.toLowerCase().endsWith(UNCONFIRMED_EMAIL_DOMAIN) ? "" : address
}

/** The same for display: an account without one says so. */
export function describeEmail(value: string | null | undefined, t: (key: string) => string): string {
  return confirmedEmail(value) || t("common.noConfirmedEmail")
}
