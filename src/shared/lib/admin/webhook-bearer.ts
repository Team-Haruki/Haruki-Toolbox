function originOf(url: string): string | null {
  const trimmed = url.trim()
  return URL.canParse(trimmed) ? new URL(trimmed).origin : null
}

/**
 * Whether an edit would send the stored bearer token to another protocol, host
 * or port. The backend refuses that until the token is entered again or
 * cleared, so the webhook dialogs ask for it before they save.
 */
export function needsBearerAgain(
  stored: { callbackUrl: string; hasBearer: boolean },
  form: { callbackUrl: string; bearer: string; clearBearer: boolean },
): boolean {
  if (!stored.hasBearer || form.clearBearer || form.bearer.trim() !== "") {
    return false
  }
  // An address that cannot be read is the address field's problem.
  const next = originOf(form.callbackUrl)
  return next !== null && next !== originOf(stored.callbackUrl)
}
