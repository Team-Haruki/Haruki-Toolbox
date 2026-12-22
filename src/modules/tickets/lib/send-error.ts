import { extractErrorMessage, readApiErrorStatus } from "@/lib/error-utils"
import { formatWait, readRetryAfter } from "@/lib/retry-after"
import { translate } from "@/shared/i18n"

/** Tickets and replies are counted over 10 minutes; the backend names that wait only in a header the gateway hides. */
const SEND_LIMIT_SECONDS = 600

/** Why a new ticket or a reply was not taken. */
export function describeTicketSendError(error: unknown, fallback: string): string {
  if (readApiErrorStatus(error) === 429) {
    return translate("core.errors.rateLimitedFor", { wait: formatWait(readRetryAfter(error) ?? SEND_LIMIT_SECONDS) })
  }
  return extractErrorMessage(error, fallback)
}
