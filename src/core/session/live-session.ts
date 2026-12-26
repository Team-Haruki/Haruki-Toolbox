import { toast } from "vue-sonner"
import type { Router } from "vue-router"
import { redirectToLogin, routeNeedsSession } from "@/core/session/login-redirect"
import {
  buildSecondFactorLoginLocation,
  forgetKratosSessionState,
  loadKratosSessionState,
} from "@/core/session/assurance"
import { bootstrapSession, loadAccount, syncAccount } from "@/core/session/bootstrap"
import { endSession } from "@/core/session/end-session"
import { clearLocalSession } from "@/core/session/local-session"
import { onSessionAnnounced } from "@/core/session/session-channel"
import { asRecord } from "@/lib/record-utils"
import { claimSessionOnce } from "@/lib/session-once"
import { translate } from "@/shared/i18n"
import { useUserStore } from "@/shared/stores/user"

/** Stops a page that reloads for another account from doing it over and over. */
const ACCOUNT_CHANGE_RELOAD_TTL_MS = 60_000

/**
 * Longest a refused request waits to learn whose session it is now: the
 * backend that refused it can be slow as well, and the page shows no error
 * and no retry until the request is rejected.
 */
const ACCOUNT_COMPARISON_WAIT_MS = 3000

let running: Promise<void> | null = null

async function followLiveSession(router: Router, leavePublicPages: boolean): Promise<void> {
  const userStore = useUserStore()
  forgetKratosSessionState()
  const state = await loadKratosSessionState()
  // Kratos did not say, or the session was ended here meanwhile.
  if (!state || !userStore.isLoggedIn) {
    return
  }

  const page = router.currentRoute.value
  const leaves = leavePublicPages || routeNeedsSession(page)
  switch (state.status) {
    case "active":
      // The comparison goes on after the wait: a reload can still follow.
      await Promise.race([
        followLiveAccount(),
        new Promise<void>((resolve) => setTimeout(resolve, ACCOUNT_COMPARISON_WAIT_MS)),
      ])
      return
    case "second-factor-required":
      // Set up on another device: this session now owes it, and is refused
      // like a signed-out one until it is passed.
      userStore.setSessionStatus("signed-out")
      if (leaves) {
        await router.push(buildSecondFactorLoginLocation(page.fullPath))
      }
      return
    case "none":
      void endSession("expired")
      if (leaves) {
        toast.error(translate("core.auth.sessionExpiredTitle"), {
          id: "session-expired",
          description: translate("core.auth.sessionExpiredDescription"),
        })
        await redirectToLogin(router, { redirect: page.fullPath, reason: "session-expired" })
      }
  }
}

/** Another account signed in from another tab: the page starts over as that one. */
async function followLiveAccount(): Promise<void> {
  const userStore = useUserStore()
  if (userStore.isVerificationRequired) {
    // There was no account yet. There is one once another tab confirmed the address.
    await syncAccount().catch(() => false)
    return
  }
  const live = await loadAccount().catch(() => null)
  if (!live?.userId || !userStore.userId || live.userId === userStore.userId) {
    return
  }
  if (!claimSessionOnce("account-change-reload", { ttlMs: ACCOUNT_CHANGE_RELOAD_TTL_MS })) {
    return
  }
  clearLocalSession()
  window.location.reload()
}

/**
 * Checks the account on screen against the session Kratos has now and
 * follows it: signed out, owing its second factor, or somebody else's.
 * Requests that are refused together share one check, one toast and one
 * redirect. For a refused request (`request-refused`) the person is taken to
 * the sign-in page from wherever they are, as nothing works until then; what
 * another tab did moves only a page that needs an account.
 */
export function checkLiveSession(router: Router, cause: "request-refused" | "other-tab"): Promise<void> {
  running ??= followLiveSession(router, cause === "request-refused").finally(() => {
    running = null
  })
  return running
}

/** Whose account this tab has saved: a document that came later may have written it. Undefined when nothing can be read. */
function savedUserId(): unknown {
  try {
    return asRecord(JSON.parse(sessionStorage.getItem(useUserStore().$id) ?? "null"))?.userId
  } catch {
    return undefined
  }
}

/**
 * "Back" can bring this document back as it was left, although the browser has
 * loaded others since. An account that was signed out or replaced meanwhile
 * must not come back with it, also when nobody answers.
 */
function followRestoredDocument(router: Router) {
  const { hasForgottenAccount, isLoggedIn, userId } = useUserStore()
  const saved = savedUserId()
  if ((!isLoggedIn && hasForgottenAccount) || (saved !== undefined && saved !== userId)) {
    window.location.reload()
  } else if (isLoggedIn) {
    void checkLiveSession(router, "other-tab")
  }
}

/** Keeps this tab in step with the session of the browser while it is open. */
export function installSessionSync(router: Router) {
  window.addEventListener("pageshow", (event) => {
    if (event.persisted) followRestoredDocument(router)
  })

  onSessionAnnounced((userId) => {
    const userStore = useUserStore()
    if (userStore.isLoggedIn) {
      if (userStore.userId !== userId) {
        void checkLiveSession(router, "other-tab")
      }
    } else if (userId !== null) {
      // Signed in over there, so here as well. What Kratos said before is out of date.
      forgetKratosSessionState()
      void bootstrapSession()
    }
  })

  // Nobody answered the bootstrap: ask again once there may be a connection.
  const retry = () => {
    if (document.visibilityState === "visible" && useUserStore().sessionStatus === "unknown") {
      void bootstrapSession()
    }
  }
  window.addEventListener("online", retry)
  document.addEventListener("visibilitychange", retry)
}
