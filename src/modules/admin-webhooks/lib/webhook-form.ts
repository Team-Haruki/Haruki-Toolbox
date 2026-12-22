import type { AdminWebhookEndpoint, AdminWebhookUpdatePayload } from "@/types/admin"

/** The dialog's fields, trimmed. */
export type WebhookFormValues = {
  callbackUrl: string
  /** Blank in an edit: the stored one is kept. */
  credential: string
  /** Blank in an edit: the stored one is kept. */
  bearer: string
  enabled: boolean
  clearBearer: boolean
}

/**
 * The changes an edit makes, and nothing else: an answer may carry a masked
 * credential, which must never be written back, and a new credential makes the
 * token the subscriber uses today worthless.
 */
export function buildWebhookUpdate(
  current: Pick<AdminWebhookEndpoint, "callbackUrl" | "enabled">,
  form: WebhookFormValues,
): AdminWebhookUpdatePayload {
  const payload: AdminWebhookUpdatePayload = {}
  if (form.callbackUrl !== current.callbackUrl) payload.callbackUrl = form.callbackUrl
  if (form.enabled !== current.enabled) payload.enabled = form.enabled
  if (form.credential) payload.credential = form.credential
  if (form.clearBearer) payload.clearBearer = true
  else if (form.bearer) payload.bearer = form.bearer
  return payload
}
