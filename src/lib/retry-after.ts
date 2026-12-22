import { isAxiosError } from "axios"
import { asRecord } from "@/lib/record-utils"
import { translate } from "@/shared/i18n"

// The backend names the wait after a refusal in the `Retry-After` header, but
// the gateway does not expose that header to a page on another origin. These
// are the places where the page can still find it.

/** Backend answers of rate limits end with "(retry after 48s)". */
const WAIT_IN_MESSAGE_RE = /\(retry after (\d+)s\)$/i

/** Refusals that name their wait in the header alone or nowhere, with the longest it can be. */
const LONGEST_WAITS: Record<string, number> = {
  "too many large uploads are being processed, please try again later": 10,
  "too many playlist requests": 60,
  // The code mails of a QQ binding, and the codes tried for one.
  "too many requests from this ip": 600,
  "too many verification emails sent by this user": 600,
  "too many verification emails sent to this address": 600,
  "too many verification attempts": 600,
}

function toSeconds(value: unknown): number | null {
  const seconds = typeof value === "string" ? Number(value) : value
  return typeof seconds === "number" && Number.isFinite(seconds) && seconds > 0 ? Math.ceil(seconds) : null
}

/** Seconds until a refused request may be sent again; null when the answer does not say. */
export function readRetryAfter(error: unknown): number | null {
  if (!isAxiosError(error) || !error.response) return null
  const { headers, data } = error.response
  const body = asRecord(data)
  const message = typeof body?.message === "string" ? body.message.trim() : ""
  return toSeconds(headers?.["retry-after"])
    ?? toSeconds(asRecord(body?.updatedData)?.retryAfter)
    ?? toSeconds(WAIT_IN_MESSAGE_RE.exec(message)?.[1])
    ?? LONGEST_WAITS[message.toLowerCase()]
    ?? null
}

/** A wait in words: "48 秒", "10 分钟", rounded up. */
export function formatWait(seconds: number): string {
  if (seconds < 120) return translate("core.wait.seconds", { n: Math.ceil(seconds) })
  const minutes = Math.ceil(seconds / 60)
  if (minutes < 120) return translate("core.wait.minutes", { n: minutes })
  return translate("core.wait.hours", { n: Math.ceil(minutes / 60) })
}
