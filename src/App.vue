<template>
  <!-- The first page did not open, so there is no layout around the message either. -->
  <PageErrorState v-if="firstPageFailed && route.matched.length === 0" class="min-h-svh" @retry="reloadPage" />
  <router-view v-else v-slot="{ Component }">
    <ErrorBoundary name="the app">
      <component :is="Component" />
    </ErrorBoundary>
  </router-view>
  <PointerEffects />
  <Toaster :theme="settingsStore.theme" :position="toastPosition" :offset="TOAST_OFFSET" :mobile-offset="TOAST_MOBILE_OFFSET" richColors/>
</template>

<script setup lang="ts">
import 'vue-sonner/style.css'
import { toast } from "vue-sonner"
import { useUserStore } from "@/shared/stores/user"
import { useSettingsStore } from "@/shared/stores/settings"
import { syncAccount } from "@/core/session/bootstrap"
import { useI18n } from "vue-i18n"
import { extractErrorMessage } from "@/lib/error-utils"
import { createLogger } from "@/lib/logger"
import { readRetryAfter } from "@/lib/retry-after"
import { claimSessionOnce } from "@/lib/session-once"
import { useRoute, useRouter } from "vue-router"
import {
  refreshBoundAccountProfiles,
  refreshBoundAccountSuites,
} from "@/shared/sekai/user-snapshot/game-account-data"
import type { SekaiRegion } from "@/types/store"
import { consumeLoginSuccessPendingFlag } from "@/modules/auth/lib/login-success"
import {
  computed,
  onBeforeUnmount,
  onMounted,
  ref,
  watch
} from "vue"
import {Toaster} from "@/components/ui/sonner";
import ErrorBoundary from "@/shared/components/ErrorBoundary.vue"
import PageErrorState from "@/shared/components/PageErrorState.vue"
import PointerEffects from "@/shared/components/PointerEffects.vue"
import { showEarlyToasts } from "@/lib/early-toasts"
import { useMediaQuery } from "@vueuse/core"

// Toasts sit top-right on desktop, below the 52 px sticky header (sonner's
// default 32 px offset put them over the header's search / settings buttons).
// Touch devices and phone-width viewports get them bottom-center instead, so
// a toast fired on load no longer covers the page title; the mobile offset
// clears the home-indicator safe area.
const compactToasts = useMediaQuery("(pointer: coarse), (max-width: 639px)")
const toastPosition = computed(() => (compactToasts.value ? "bottom-center" : "top-right"))
const TOAST_OFFSET = { top: 68, right: 24, bottom: 24 }
const TOAST_MOBILE_OFFSET = { bottom: "calc(16px + env(safe-area-inset-bottom))", left: 16, right: 16 }

const userStore = useUserStore()
const settingsStore = useSettingsStore()
const route = useRoute()
const router = useRouter()
const firstPageFailed = ref(false)
router.isReady().catch(() => {
  firstPageFailed.value = true
})
onMounted(showEarlyToasts)
let syncing = false
let syncRetryTimer: ReturnType<typeof setTimeout> | null = null
let syncRetryCount = 0
const profileRefreshSignature = ref("")
const MAX_SYNC_RETRIES = 3
const BOUND_ACCOUNT_PREFETCH_TTL_MS = 5 * 60_000
const { t } = useI18n()
const logger = createLogger("app-settings-sync")
const hasLoginSuccessFlag = ref(false)
const boundGameAccountSignature = computed(() => {
  const accounts = Array.isArray(userStore.gameAccountBindings) ? userStore.gameAccountBindings : []
  return accounts
    .map((account) => `${account.server}:${String(account.userId).trim()}`)
    .sort((left, right) => left.localeCompare(right))
    .join("|")
})

// A browser does not ask again for a script it could not load in this document.
function reloadPage() {
  window.location.reload()
}

function consumeLoginSuccessFlag() {
  return consumeLoginSuccessPendingFlag(route.query._login_success === "1")
}

function stopSyncRetry() {
  if (syncRetryTimer !== null) {
    clearTimeout(syncRetryTimer)
    syncRetryTimer = null
  }
  syncRetryCount = 0
}

function clearLoginSuccessFlag() {
  hasLoginSuccessFlag.value = false
}

function clearLegacyLoginSuccessQuery() {
  if (route.query._login_success !== "1") {
    return
  }

  const nextQuery = { ...route.query }
  delete nextQuery._login_success
  void router.replace({
    path: route.path,
    query: nextQuery,
    hash: route.hash,
  })
}

hasLoginSuccessFlag.value = consumeLoginSuccessFlag()

watch(
  () => route.query._login_success,
  () => {
    if (!hasLoginSuccessFlag.value) {
      hasLoginSuccessFlag.value = consumeLoginSuccessFlag()
    }
    clearLegacyLoginSuccessQuery()
  },
  { immediate: true }
)

/** The account's record is still owed: the session is known from Kratos alone. */
function needsAccountSync() {
  return userStore.isLoggedIn && userStore.settingsSyncState !== "synced"
}

function scheduleSyncRetry(error: unknown) {
  if (syncRetryCount >= MAX_SYNC_RETRIES) {
    return false
  }

  const delayMs = 1000 * Math.max(2 ** syncRetryCount, readRetryAfter(error) ?? 0)
  syncRetryCount += 1
  syncRetryTimer = setTimeout(() => {
    syncRetryTimer = null
    if (needsAccountSync()) {
      void syncUserSettings()
    }
  }, delayMs)
  return true
}

async function syncUserSettings() {
  if (syncing) return

  syncing = true
  let superseded = false
  try {
    superseded = !await syncAccount()
    if (!superseded && syncRetryCount > 0) {
      toast.success(t("core.sync.successTitle"))
    }
    stopSyncRetry()
  } catch (e) {
    // The bootstrap's own request may have settled it, or the session ended.
    if (!needsAccountSync()) return
    if (userStore.isEmailUnlinked || userStore.isVerificationRequired) {
      // The answer stays the same; the layout or the verification page says what to do.
      stopSyncRetry()
      userStore.setSettingsSyncState("failed")
      return
    }
    if (scheduleSyncRetry(e)) return
    userStore.setSettingsSyncState("failed")
    logger.error("Failed to sync settings", e)
    // The retries above run silently; a backend that stays unreachable is
    // reported once per tab, not on every page that re-triggers the sync.
    if (claimSessionOnce("settings-sync-failed")) {
      toast.warning(t("core.sync.failedTitle"), {
        description: extractErrorMessage(e, t("core.sync.failedDescription")),
      })
    }
  } finally {
    syncing = false
  }

  // The session ended and another one began while the record was on its way.
  if (superseded && needsAccountSync()) {
    void syncUserSettings()
  }
}

watch(
  [() => userStore.sessionStatus, () => userStore.settingsSyncState],
  ([status, syncState]) => {
    if (status === "checking") return
    if (status !== "signed-in") {
      userStore.setSettingsSyncState("idle")
      stopSyncRetry()
      clearLoginSuccessFlag()
    } else if (syncState === "loading" && syncRetryTimer === null) {
      void syncUserSettings()
    }
  },
  { immediate: true }
)

watch(
  [() => userStore.isLoggedIn, () => userStore.userId, () => userStore.settingsSyncState, boundGameAccountSignature],
  ([loggedIn, userId, settingsSyncState, accountSignature]) => {
    if (!loggedIn || !userId) {
      profileRefreshSignature.value = ""
      return
    }
    if (settingsSyncState !== "synced") {
      return
    }
    if (!accountSignature) {
      return
    }

    const signature = `${userId}:${accountSignature}`
    if (profileRefreshSignature.value === signature) {
      return
    }

    profileRefreshSignature.value = signature
    // The boot refresh is a cache warm-up: pages re-check on demand, so a
    // reload within a few minutes need not hit /profile and /suite again.
    if (!claimSessionOnce(`bound-account-prefetch:${signature}`, { ttlMs: BOUND_ACCOUNT_PREFETCH_TTL_MS })) {
      return
    }
    const accounts = Array.isArray(userStore.gameAccountBindings) ? userStore.gameAccountBindings : []
    void refreshBoundAccountProfiles({
      toolboxUserId: userId,
      accounts,
    })
    void prefetchBoundAccountSuites(userId, accounts, signature)
  },
  { immediate: true },
)

/**
 * Warms the suite cache for every bound account. Silent by design: a
 * loading/success toast on every page load is noise, and the "no uploaded
 * data" case is already explained inline by the pages that need the data.
 * Only a genuine failure surfaces, once per session per account set.
 */
async function prefetchBoundAccountSuites(
  toolboxUserId: string,
  accounts: readonly { server: SekaiRegion; userId: string | number }[],
  signature: string,
) {
  if (accounts.length === 0) {
    return
  }

  let failed: number
  try {
    const result = await refreshBoundAccountSuites({
      toolboxUserId,
      accounts,
    })
    failed = result.failed

    if (failed === 0 && result.updated > 0 && route.path === "/") {
      toast.success(t("core.suitePrefetch.successTitle"), {
        description: t("core.suitePrefetch.successDescription", { updated: result.updated, total: result.total }),
        duration: 3000,
      })
    }
  } catch (e) {
    logger.error("Failed to prefetch bound account suites", e)
    failed = accounts.length
  }

  if (failed > 0 && claimSessionOnce(`bound-account-prefetch-failed:${signature}`)) {
    toast.warning(t("core.suitePrefetch.partialTitle"), {
      description: t("core.suitePrefetch.partialDescription", { failed, total: accounts.length }),
    })
  }
}

watch(
  [hasLoginSuccessFlag, () => userStore.settingsSyncState, () => userStore.sessionStatus],
  ([enabled, settingsSyncState]) => {
    if (!enabled || userStore.isSessionPending) {
      return
    }

    if (!userStore.isLoggedIn || settingsSyncState === "failed") {
      clearLoginSuccessFlag()
      return
    }

    if (settingsSyncState !== "synced") {
      return
    }

    toast.success(t("auth.login.toast.loginSuccessTitle"), {
      description: t("auth.login.toast.loginSuccessDescription"),
    })

    clearLoginSuccessFlag()
  },
  { immediate: true }
)

onBeforeUnmount(() => {
  stopSyncRetry()
})
</script>
