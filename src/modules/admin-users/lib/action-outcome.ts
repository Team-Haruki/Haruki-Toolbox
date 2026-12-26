/**
 * What the backend did not manage to finish in an account action, in words.
 * These requests answer 200 with the leftovers in the body, so a success toast
 * alone would hide them.
 */
import { extractErrorMessage, getApiErrorMessage } from "@/lib/error-utils"
import { type AdminBatchOutcome, type AdminBatchReport, isBatchComplete } from "@/shared/lib/admin/batch-result"
import type { AdminUserBatchItem } from "@/types/admin"
import { isAxiosError } from "axios"

type Translate = (key: string, params?: Record<string, unknown>) => string

export type UserBatchAction = "ban" | "unban" | "forceLogout" | "role" | "allowCN"

const OUTCOME = "adminUsers.outcome"

/** The part of a ban's clean-up that failed, or null when nothing was left behind. */
export function describeBanLeftovers(
  result: { clearedSessions?: boolean; revokedOAuthTokens?: boolean },
  t: Translate
): string | null {
  const sessionsLeft = result.clearedSessions === false
  const tokensLeft = result.revokedOAuthTokens === false
  if (!sessionsLeft && !tokensLeft) return null
  if (sessionsLeft && tokensLeft) return t(`${OUTCOME}.banSessionsAndTokensLeft`)
  return t(sessionsLeft ? `${OUTCOME}.banSessionsLeft` : `${OUTCOME}.banTokensLeft`)
}

/** The backend tells the temporary password of a reset once: nobody can look it up any more. */
export function describeTemporaryPasswordGone(t: Translate): { title: string; description: string } {
  return { title: t(`${OUTCOME}.temporaryPasswordGoneTitle`), description: t(`${OUTCOME}.temporaryPasswordGone`) }
}

function describeBatchItem(item: AdminUserBatchItem, action: UserBatchAction, t: Translate): string {
  const message = item.message?.trim() ?? ""
  if (item.success) {
    // Batch ban reports its clean-up only through this message.
    const leftovers = describeBanLeftovers({
      clearedSessions: !/clear user sessions/i.test(message),
      revokedOAuthTokens: !/revoke oauth tokens/i.test(message),
    }, t)
    return leftovers ?? message
  }
  if (item.code === "user_not_found") return t(`${OUTCOME}.userNotFound`)
  if (item.code === "permission_denied") return t(`${OUTCOME}.permissionDenied`)
  if (item.code === "no_second_factor") return t("backendMessages.targetNeedsSecondFactor")
  if (action === "forceLogout") return t(`${OUTCOME}.sessionsMaybeLeft`)
  return message ? t(`${OUTCOME}.failedWithDetail`, { detail: message }) : t(`${OUTCOME}.failed`)
}

/** What to show after a batch, or null when it went through for every user. */
export function buildUserBatchReport(
  outcome: AdminBatchOutcome<AdminUserBatchItem>,
  action: UserBatchAction,
  nameOf: (userId: string) => string | undefined,
  t: Translate
): AdminBatchReport | null {
  if (isBatchComplete(outcome)) return null
  return {
    title: t(`${OUTCOME}.batchTitle.${action}`),
    succeeded: outcome.succeeded,
    failed: outcome.failed.length,
    incomplete: outcome.incomplete.length,
    problems: [...outcome.failed, ...outcome.incomplete].map((item) => ({
      key: item.userId,
      id: item.userId,
      name: nameOf(item.userId) || t("adminUsers.common.fallback"),
      reason: describeBatchItem(item, action, t),
    })),
  }
}

/** The users another ban can help: one who is gone, or whom this admin may not ban, stays that way. */
export function retryableBanIds(outcome: AdminBatchOutcome<AdminUserBatchItem>): string[] {
  return [...outcome.failed, ...outcome.incomplete]
    .filter((item) => item.code !== "user_not_found" && item.code !== "permission_denied")
    .map((item) => item.userId)
}

/**
 * A failed e-mail change can have changed the sign-in address already, with
 * only the site's own copy left behind; repeating it then completes the change.
 */
export function describeEmailUpdateError(error: unknown, t: Translate): string {
  const raw = isAxiosError(error) ? getApiErrorMessage(error.response?.data) ?? "" : ""
  if (/updated in identity provider/i.test(raw)) return t(`${OUTCOME}.emailHalfUpdated`)
  if (/email already in use/i.test(raw)) return t(`${OUTCOME}.emailTaken`)
  return extractErrorMessage(error, t("adminUsers.detail.toast.updateEmailFailedTitle"))
}

/** The kinds of Kratos that sign somebody in by themselves; the others are second factors. */
const SIGN_IN_METHOD_LABELS: Record<string, string> = {
  password: "password",
  passkey: "passkey",
  oidc: "linkedAccount",
  saml: "linkedAccount",
}

/**
 * How the account can still be signed in to after its address was changed, or
 * null when nobody knows (backends before this answer) or nothing is left.
 */
export function describeRemainingSignIn(methods: readonly string[] | undefined, t: Translate): string | null {
  const labels = new Set((methods ?? []).flatMap((method) => SIGN_IN_METHOD_LABELS[method] ?? []))
  if (!labels.size) return null
  const names = [...labels].map((label) => t(`${OUTCOME}.signInMethods.${label}`)).join(t(`${OUTCOME}.signInMethods.separator`))
  return t(labels.has("password") ? `${OUTCOME}.signInKeptWithPassword` : `${OUTCOME}.signInKept`, { methods: names })
}
