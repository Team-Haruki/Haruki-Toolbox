import { until } from "@vueuse/core"
import { isBackendMessage, readApiErrorStatus } from "@/lib/error-utils"
import { TranslatedError } from "@/lib/translated-error"
import { getCurrentUser } from "@/core/session/account-api"
import { sweepAccountData } from "@/core/session/account-data"
import { loadKratosSessionState } from "@/core/session/assurance"
import { isAddressUnverified, owesEmailVerification } from "@/core/session/email-verification"
import { endSession } from "@/core/session/end-session"
import { adoptKratosSession, applyAccount, currentSessionEpoch } from "@/core/session/local-session"
import { announceSession } from "@/core/session/session-channel"
import { translate } from "@/shared/i18n"
import { useUserStore } from "@/shared/stores/user"
import type { UserSettings } from "@/types/get-settings"

/** How long the backend may take to say who is signed in before Kratos is asked as well. */
const KRATOS_HEDGE_MS = 1500

/**
 * How much longer the backend may take when Kratos knows no session, or one
 * whose address is not confirmed. A ban ends the session in Kratos as well,
 * and only the backend says why; and only it knows whether there is an account.
 */
const BACKEND_REASON_MS = 1000

/** Longest a navigation is held back for the session or for the account's record. */
const SESSION_WAIT_MS = 4000

/** The sweep reads whole databases, so it stays clear of the first page's own work. */
const SWEEP_DELAY_MS = 10_000

let accountRequest: { epoch: number; record: Promise<UserSettings> } | null = null
let bootstrap: { epoch: number; done: Promise<void> } | null = null
let sweepScheduled = false

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

/** The complete record of the signed-in account; callers that ask while one is on its way share it. */
export function loadAccount(): Promise<UserSettings> {
  const epoch = currentSessionEpoch()
  if (accountRequest?.epoch === epoch) {
    return accountRequest.record
  }

  const record = getCurrentUser({ skipErrorToast: true, skipAuthRedirect: true }).then((response) => {
    if (response.status !== 200) {
      throw new TranslatedError(translate("core.sync.unexpectedStatusDescription", { status: response.status }))
    }
    if (!response.updatedData) {
      throw new TranslatedError(translate("core.sync.missingUpdatedDataDescription"))
    }
    return response.updatedData
  })
  const request = { epoch, record }
  const forget = () => {
    if (accountRequest === request) {
      accountRequest = null
    }
  }
  accountRequest = request
  record.then(forget, forget)
  return record
}

/**
 * Loads the account's record and puts it on screen. False when the session
 * ended while it was on its way; rejects when it could not be loaded.
 */
export async function syncAccount(): Promise<boolean> {
  const epoch = currentSessionEpoch()
  const account = await loadAccount().catch(async (error: unknown) => {
    if (epoch === currentSessionEpoch() && isBackendMessage(error, "emailNotLinked")) {
      useUserStore().setEmailUnlinked(true)
    } else if (readApiErrorStatus(error) === 401 && await owesEmailVerification() && epoch === currentSessionEpoch()) {
      useUserStore().setVerificationRequired(true)
    }
    throw error
  })
  if (epoch !== currentSessionEpoch()) {
    return false
  }

  applyAccount(account)
  const { userId } = useUserStore()
  if (userId) {
    announceSession(userId)
    scheduleSweep(userId)
  }
  return true
}

/** Once per document: a confirmed account deletes what others left in this browser. */
function scheduleSweep(userId: string) {
  if (sweepScheduled) {
    return
  }
  sweepScheduled = true
  const epoch = currentSessionEpoch()
  setTimeout(() => {
    if (epoch === currentSessionEpoch()) {
      void sweepAccountData(userId)
    }
  }, SWEEP_DELAY_MS)
}

async function findSession(): Promise<void> {
  const userStore = useUserStore()
  const epoch = currentSessionEpoch()
  const undecided = () => epoch === currentSessionEpoch() && userStore.isSessionPending

  userStore.setSessionStatus("checking")
  // The record settles the matter whenever it arrives, however late.
  const synced = syncAccount().catch(() => false)
  await Promise.race([synced, delay(KRATOS_HEDGE_MS)])
  if (!undecided()) {
    return
  }

  const state = await loadKratosSessionState()
  if (!undecided()) {
    return
  }
  switch (state?.status) {
    case "active":
      // Whether there is an account at all decides where the first page leads.
      if (isAddressUnverified(state.session)) {
        await Promise.race([synced, delay(BACKEND_REASON_MS)])
        if (!undecided()) {
          return
        }
      }
      adoptKratosSession(state.session)
      return
    case "none":
      await Promise.race([synced, delay(BACKEND_REASON_MS)])
      if (!undecided()) {
        return
      }
      // The store is signed out at once; nobody has to wait for the deletes.
      void endSession("expired")
      return
    case "second-factor-required":
      // There is a session, but nothing may be read with it yet. The sign-in
      // page and the admin guard ask for the second factor.
      userStore.setSessionStatus("signed-out")
      return
    default:
      await synced
      if (undecided()) {
        userStore.setSessionStatus("unknown")
      }
  }
}

/**
 * Finds out who this browser is signed in as and settles
 * `userStore.sessionStatus`. The backend is asked first, since only it knows
 * the whole account; Kratos decides when it fails or is slow. When neither
 * answers the status is `unknown` and the cached account stays.
 *
 * Nothing waits for it to mount: a page that needs a session has
 * `waitForSession` in its guard, the rest follows the store.
 */
export function bootstrapSession(): Promise<void> {
  const epoch = currentSessionEpoch()
  if (bootstrap?.epoch === epoch) {
    return bootstrap.done
  }

  const attempt = { epoch, done: findSession() }
  bootstrap = attempt
  return attempt.done.finally(() => {
    if (bootstrap === attempt) {
      bootstrap = null
    }
  })
}

/**
 * Resolves once the session is known, or after `timeoutMs`: read the status
 * afterwards. Asks again when the last attempt had no answer.
 */
export async function waitForSession(timeoutMs = SESSION_WAIT_MS): Promise<void> {
  const userStore = useUserStore()
  if (userStore.sessionStatus === "unknown") {
    void bootstrapSession()
  }
  await until(() => userStore.isSessionPending).toBe(false, { timeout: timeoutMs })
}

/** One more try at the account's record, for a page that cannot open without it; gives up after `timeoutMs`. */
export async function waitForAccount(timeoutMs = SESSION_WAIT_MS): Promise<void> {
  await Promise.race([syncAccount().catch(() => false), delay(timeoutMs)])
}
