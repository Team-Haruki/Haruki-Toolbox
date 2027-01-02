import { formatWait } from "@/lib/retry-after"
import {
  hasJobTransferred,
  isKnownApiErrorCode,
  isKnownJobErrorCode,
  isKnownJobWarningCode,
  remainingParts,
  type InheritJob,
  type InheritJobSubstep,
  type InheritProblem,
} from "@/modules/tools/lib/inherit-job"

type Translate = (key: string, params?: Record<string, unknown>) => string

export interface InheritErrorLike {
  code: string
  message: string
  status?: number
  retryAfter?: number | null
}

/**
 * Text for a refused job or vault request: the UI's own sentence for every
 * code of the contract, the backend's (Chinese) message for a code this build
 * does not know, a transport sentence when the server never answered.
 */
export function describeInheritApiError(t: Translate, error: InheritErrorLike): string {
  if (error.code && isKnownApiErrorCode(error.code)) {
    const text = t(`tools.uploadData.inheritErrors.${error.code}`)
    if (error.retryAfter && error.retryAfter > 0) {
      // The wait is a parenthetical on the error, not a second sentence: the
      // error copy ends without a period.
      return t("tools.uploadData.inheritErrors.retryAfter", { message: text, wait: formatWait(error.retryAfter) })
    }
    return text
  }
  if (error.message && error.status) return error.message
  if (!error.status) return t("tools.uploadData.inheritErrors.network")
  return t("tools.uploadData.inheritErrors.unknown", { status: error.status })
}

/**
 * Why the job stopped. Pass the job when it is known: game_version_outdated
 * and execute_uncertain read differently once the transfer went through.
 */
export function describeJobError(t: Translate, problem: InheritProblem, job?: InheritJob): string {
  if (problem.code === "game_version_outdated" && job && hasJobTransferred(job)) {
    return t("tools.uploadData.inheritJob.errors.game_version_outdated_after_transfer")
  }
  if (problem.code === "execute_uncertain" && job?.codeState === "used") {
    return t("tools.uploadData.inheritJob.errors.execute_uncertain_after_transfer")
  }
  if (isKnownJobErrorCode(problem.code)) return t(`tools.uploadData.inheritJob.errors.${problem.code}`)
  return problem.message || t("tools.uploadData.inheritJob.errors.internal_error")
}

/** A problem that did not stop the job. */
export function describeJobWarning(t: Translate, problem: InheritProblem): string {
  if (isKnownJobWarningCode(problem.code)) return t(`tools.uploadData.inheritJob.warnings.${problem.code}`)
  return problem.message || problem.code
}

/**
 * Why a sub-step failed. The backend's note is a short English reason
 * ("network error", "status 503"); one this build does not know keeps its own
 * text, so a screenshot still says what happened. A sub-step that went well
 * may carry a note too (the versions it found), shown as it is.
 */
export function describeSubstepNote(t: Translate, { status, note }: Pick<InheritJobSubstep, "status" | "note">): string {
  if (!note || (status !== "failed" && status !== "warning")) return note
  const key = "tools.uploadData.inheritJob.substepNotes"
  if (note === "network error") return t(`${key}.network`)
  if (note === "maintenance" || note === "unchanged") return t(`${key}.${note}`)
  const httpStatus = /^status (\d{3})$/.exec(note)?.[1]
  return httpStatus ? t(`${key}.status`, { status: httpStatus }) : t(`${key}.other`, { note })
}

/** "2天 3小时" / "3小时 12分" / "4分 9秒" from the shared catalog countdown strings; null once passed. */
export function formatInheritRemaining(t: Translate, target: string | number | null | undefined, now: number): string | null {
  if (target == null) return null
  const targetMs = typeof target === "number" ? target : Date.parse(target)
  if (Number.isNaN(targetMs)) return null
  const parts = remainingParts(targetMs, now)
  if (!parts) return null
  if (parts.days > 0) {
    return `${t("catalog.countdown.days", { days: parts.days })} ${t("catalog.countdown.hours", { hours: parts.hours })}`
  }
  if (parts.hours > 0) {
    return `${t("catalog.countdown.hours", { hours: parts.hours })} ${t("catalog.countdown.minutes", { minutes: parts.minutes })}`
  }
  return `${t("catalog.countdown.minutes", { minutes: parts.minutes })} ${t("catalog.countdown.seconds", { seconds: parts.seconds })}`
}
