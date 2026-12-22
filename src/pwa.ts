import { reactive } from "vue"
import type { RouteLocationNormalized, Router } from "vue-router"
import { toast } from "vue-sonner"
import {
  APP_UPDATE_MESSAGE_ACK,
  APP_UPDATE_MESSAGE_HELLO,
  APP_UPDATE_MESSAGE_PROBE,
  APP_UPDATE_MESSAGE_SKIP_WAITING,
  readAppUpdateMessage,
  type AppUpdateClientBuild,
} from "@/lib/app-update-protocol"
import { deleteBadAssetEntries } from "@/lib/app-asset-cache"
import { isAppUpdateHeld } from "@/lib/app-update-hold"
import {
  decideAppUpdate,
  evaluateReloadGuard,
  isChunkLoadError,
  isProtectedInputType,
  normalizeBuildInfo,
  parseReloadGuardState,
  UPDATE_RELOAD_GUARD_OPTIONS,
  type AppBuildInfo,
  type ReloadGuardOptions,
} from "@/lib/app-update-policy"
import { createLogger } from "@/lib/logger"
import { scheduleAssetWarmup, warmAssetCache } from "@/pwa-asset-warmup"
import { translate } from "@/shared/i18n"

// Update policy (see also src/sw.ts and src/lib/app-update-policy.ts):
// - A new Service Worker activates at once and navigations are network-first,
//   so any reload or new tab lands on the deployed build.
// - Open tabs compare their build with /build-info.json every few minutes, when
//   they become visible again and when a new worker takes control.
// - A newer build is offered through a prompt; a tab that has been hidden for
//   a while with nothing to lose (typed text, or what holds the page, see
//   src/lib/app-update-hold.ts) reloads silently instead.
// - A build below the deployment's `minSupportedVersion` reloads regardless,
//   after a one-minute grace period when there is something to lose.
// - A lazily-loaded chunk that no longer exists triggers one guarded reload.

const BUILD_INFO_CHECK_INTERVAL_MS = 10 * 60 * 1000
const BUILD_INFO_URL = `${import.meta.env.BASE_URL}build-info.json`
const SERVICE_WORKER_URL = `${import.meta.env.BASE_URL}sw.js`
const UPDATE_TOAST_ID = "haruki-toolbox-app-update"
const CHUNK_ERROR_TOAST_ID = "haruki-toolbox-chunk-error"
/** How long a forced update waits when a reload would lose something. */
const FORCED_UPDATE_GRACE_MS = 60 * 1000
/** How long a forced update shows its notice before reloading. */
const FORCED_UPDATE_NOTICE_MS = 1500
const SERVICE_WORKER_UPDATE_TIMEOUT_MS = 5000
const RELOAD_GUARD_STORAGE_KEY = "haruki-toolbox:app-reload-guard"

/** Build-info polling runs in production, and in the e2e suite on request. */
const updateChecksEnabled = import.meta.env.PROD || import.meta.env.VITE_APP_UPDATE_CHECKS === "true"

const currentBuildInfo: AppBuildInfo = {
  version: __APP_VERSION__,
  gitCommit: __APP_GIT_COMMIT__,
  buildTime: __APP_BUILD_TIME__,
}

export const appUpdateState = reactive({
  current: currentBuildInfo,
  remote: null as AppBuildInfo | null,
  updateAvailable: false,
  /** The running build is below the deployment's minimum supported version. */
  forced: false,
  checking: false,
  applying: false,
  serviceWorkerReady: false,
  offlineReady: false,
  checkedAt: null as string | null,
  lastError: null as string | null,
})

const logger = createLogger("pwa")
let serviceWorkerRegistration: ServiceWorkerRegistration | null = null
let updatePromptCommit: string | null = null
let updateChecksStarted = false
let forcedUpdateTimer: ReturnType<typeof window.setTimeout> | null = null
let reloading = false
let hadController = false
let hiddenSince: number | null = null
const editedFields = new Set<HTMLElement>()

function currentClientBuild(): AppUpdateClientBuild {
  return { version: currentBuildInfo.version, gitCommit: currentBuildInfo.gitCommit }
}

// --- Unsaved input -----------------------------------------------------------

function isProtectedField(target: EventTarget | null): target is HTMLElement {
  if (target instanceof HTMLTextAreaElement) {
    return true
  }
  if (target instanceof HTMLInputElement) {
    return isProtectedInputType(target.type)
  }
  return target instanceof HTMLElement && target.isContentEditable
}

/**
 * Whether a field the reader typed into is still on screen and non-empty.
 * Leaving the page (or clearing the field) drops it, so a search box typed
 * into an hour ago on another route does not block silent updates.
 */
export function hasUnsavedInput() {
  for (const field of editedFields) {
    if (!field.isConnected) {
      editedFields.delete(field)
      continue
    }
    if (field.closest("[data-app-update-safe]")) {
      continue
    }
    const value = field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement
      ? field.value
      : field.textContent
    if (value && value.trim() !== "") {
      return true
    }
  }
  return false
}

/** Whether a reload would cost the reader something right now. */
function isBusy() {
  return hasUnsavedInput() || isAppUpdateHeld()
}

function trackUnsavedInput() {
  document.addEventListener("input", (event) => {
    if (event.isTrusted && isProtectedField(event.target)) {
      editedFields.add(event.target)
    }
  }, true)
}

function currentHiddenForMs() {
  return hiddenSince === null ? 0 : Date.now() - hiddenSince
}

function trackVisibility() {
  hiddenSince = document.visibilityState === "hidden" ? Date.now() : null
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") {
      hiddenSince = Date.now()
      return
    }

    const hiddenForMs = currentHiddenForMs()
    hiddenSince = null
    if (updateChecksStarted) {
      runBackgroundCheck(hiddenForMs)
    }
  })
}

// --- Service Worker messaging ---------------------------------------------------

function announceTo(worker: ServiceWorker | null | undefined) {
  worker?.postMessage({ type: APP_UPDATE_MESSAGE_HELLO, build: currentClientBuild() })
}

function handleControllerChange() {
  const container = navigator.serviceWorker
  announceTo(container.controller)

  if (!hadController) {
    hadController = true
    appUpdateState.offlineReady = true
    toast.success(translate("core.pwa.offlineReadyTitle"))
    return
  }

  // A newer worker took over (it activates without waiting). The page keeps
  // running; the build check decides whether to prompt, apply or force.
  if (updateChecksStarted && !reloading) {
    void checkForAppUpdate({ silent: true })
  }
}

/**
 * Must run before anything else at boot: it answers the Service Worker's
 * post-activation probe (an unanswered window is treated as a legacy build
 * and reloaded) and starts tracking unsaved input and visibility.
 */
export function installAppUpdateMessaging() {
  trackUnsavedInput()
  trackVisibility()

  if (!("serviceWorker" in navigator)) {
    return
  }

  const container = navigator.serviceWorker
  container.addEventListener("message", (event) => {
    const message = readAppUpdateMessage(event.data)
    if (message?.type !== APP_UPDATE_MESSAGE_PROBE) {
      return
    }
    const worker = event.source instanceof ServiceWorker ? event.source : container.controller
    worker?.postMessage({ type: APP_UPDATE_MESSAGE_ACK, build: currentClientBuild() })
  })
  container.startMessages()
  hadController = !!container.controller
  announceTo(container.controller)
  container.addEventListener("controllerchange", handleControllerChange)
}

// --- Registration and checks -------------------------------------------------------

export async function registerAppServiceWorker() {
  if (updateChecksEnabled) {
    startUpdateChecks()
  }

  if (!import.meta.env.PROD || !("serviceWorker" in navigator)) {
    return
  }

  // The runtime image cache was renamed to sekai-image-assets-v2 after
  // opaque error responses poisoned it; workbox only cleans up outdated
  // precaches, so drop the abandoned cache ourselves.
  if (typeof caches !== "undefined") {
    caches.delete("sekai-image-assets").catch(() => {})
  }

  try {
    // updateViaCache 'none': the browser revalidates sw.js and everything it
    // imports with the server on every update check, whatever the HTTP
    // cache headers say.
    const registration = await navigator.serviceWorker.register(SERVICE_WORKER_URL, {
      scope: import.meta.env.BASE_URL,
      updateViaCache: "none",
    })
    serviceWorkerRegistration = registration
    appUpdateState.serviceWorkerReady = true
    // A worker left waiting by a pre-9.9 build is told to take over now.
    registration.waiting?.postMessage({ type: APP_UPDATE_MESSAGE_SKIP_WAITING })
    scheduleAssetWarmup()
  } catch (error) {
    appUpdateState.lastError = error instanceof Error ? error.message : String(error)
    logger.warn("Failed to register service worker", error)
  }
}

function runBackgroundCheck(hiddenForMs?: number) {
  if (!navigator.onLine || reloading) {
    return
  }

  serviceWorkerRegistration?.update().catch(() => undefined)
  void checkForAppUpdate({ silent: true, hiddenForMs })
}

function startUpdateChecks() {
  if (updateChecksStarted) {
    return
  }
  updateChecksStarted = true

  runBackgroundCheck()
  window.setInterval(() => runBackgroundCheck(), BUILD_INFO_CHECK_INTERVAL_MS)
  window.addEventListener("online", () => runBackgroundCheck())
}

export async function checkForAppUpdate(options: { silent?: boolean, hiddenForMs?: number } = {}) {
  if (!updateChecksEnabled) {
    appUpdateState.checkedAt = new Date().toISOString()
    if (!options.silent) {
      toast.info(translate("core.pwa.devTitle"), {
        description: translate("core.pwa.devDescription"),
      })
    }
    return appUpdateState.remote
  }

  if (appUpdateState.checking || reloading) {
    return appUpdateState.remote
  }

  appUpdateState.checking = true
  appUpdateState.lastError = null

  try {
    const remote = await fetchRemoteBuildInfo()
    appUpdateState.remote = remote
    appUpdateState.checkedAt = new Date().toISOString()

    const decision = decideAppUpdate({
      current: currentBuildInfo,
      remote,
      busy: isBusy(),
      hiddenForMs: options.hiddenForMs ?? currentHiddenForMs(),
    })

    switch (decision) {
      case "force":
        startForcedUpdate(remote)
        break
      case "apply":
        appUpdateState.updateAvailable = true
        if (consumeReloadGuard(`update:${remote.gitCommit}`, UPDATE_RELOAD_GUARD_OPTIONS)) {
          void reloadIntoDeployedBuild(undefined, { unlessBusy: true })
        } else {
          showAppUpdatePrompt(remote)
        }
        break
      case "prompt":
        appUpdateState.updateAvailable = true
        showAppUpdatePrompt(remote)
        // Pull the new build's chunks down in the background while the prompt
        // is up, so accepting it reloads into an already-cached build.
        void warmAssetCache()
        break
      default:
        appUpdateState.updateAvailable = false
        updatePromptCommit = null
        if (!options.silent) {
          toast.success(translate("core.pwa.currentTitle"))
        }
    }

    return remote
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    appUpdateState.lastError = message
    // The dev server has no build-info.json; only e2e specs that mock it care.
    if (import.meta.env.PROD || !options.silent) {
      logger.warn("Failed to check app update", error)
    }
    if (!options.silent) {
      toast.error(translate("core.pwa.checkFailedTitle"), {
        description: translate("core.pwa.checkFailedDescription"),
      })
    }
    return appUpdateState.remote
  } finally {
    appUpdateState.checking = false
  }
}

/** The reader accepted the update (prompt action or settings dialog). */
export async function applyAppUpdate() {
  if (appUpdateState.applying) {
    return
  }

  appUpdateState.applying = true
  toast.loading(translate("core.pwa.applyingTitle"), {
    id: UPDATE_TOAST_ID,
    description: translate("core.pwa.applyingDescription"),
    duration: Number.POSITIVE_INFINITY,
  })

  await reloadIntoDeployedBuild()
}

function startForcedUpdate(remote: AppBuildInfo) {
  appUpdateState.updateAvailable = true
  appUpdateState.forced = true
  if (forcedUpdateTimer !== null || reloading) {
    return
  }

  if (!consumeReloadGuard(`update:${remote.gitCommit}`, UPDATE_RELOAD_GUARD_OPTIONS)) {
    // Reloading already failed to bring the deployed build (a stale cache in
    // front of the site, most likely). Never loop; leave it to the reader.
    logger.warn("Forced update suppressed by the reload guard", remote.gitCommit)
    showAppUpdatePrompt(remote)
    return
  }

  const busy = isBusy()
  toast.warning(translate("core.pwa.forcedUpdateTitle"), {
    id: UPDATE_TOAST_ID,
    description: busy
      ? translate("core.pwa.forcedUpdateWithInputDescription", { version: remote.version })
      : translate("core.pwa.forcedUpdateDescription", { version: remote.version }),
    duration: Number.POSITIVE_INFINITY,
    action: {
      label: translate("core.pwa.updateAction"),
      onClick(event) {
        event.preventDefault()
        void applyAppUpdate()
      },
    },
  })
  forcedUpdateTimer = window.setTimeout(() => {
    void reloadIntoDeployedBuild()
  }, busy ? FORCED_UPDATE_GRACE_MS : FORCED_UPDATE_NOTICE_MS)
}

/**
 * Gets the newest worker in (best effort, bounded) and reloads. The reload
 * itself is what matters: navigations are network-first, so it fetches the
 * deployed index.html even if the worker update has not finished.
 */
async function reloadIntoDeployedBuild(target?: string, options: { unlessBusy?: boolean } = {}) {
  if (reloading) {
    return
  }
  reloading = true

  const registration = serviceWorkerRegistration
  await Promise.race([
    Promise.all([registration?.update().catch(() => undefined), clearBadAssets()]),
    new Promise((resolve) => window.setTimeout(resolve, SERVICE_WORKER_UPDATE_TIMEOUT_MS)),
  ])
  registration?.waiting?.postMessage({ type: APP_UPDATE_MESSAGE_SKIP_WAITING })

  // A silent update must not discard what the reader started meanwhile.
  if (options.unlessBusy && isBusy()) {
    reloading = false
    showAppUpdatePrompt(appUpdateState.remote)
    return
  }

  if (target && target !== `${window.location.pathname}${window.location.search}${window.location.hash}`) {
    window.location.assign(target)
  } else {
    window.location.reload()
  }
}

/** The page is on its way out: a failure in it is not worth showing any more. */
export function isAppReloading() {
  return reloading
}

/** A page cached in place of a chunk would come back with every reload. */
async function clearBadAssets() {
  if (typeof caches === "undefined") {
    return
  }
  try {
    const deleted = await deleteBadAssetEntries(caches)
    if (deleted > 0) {
      logger.warn(`Dropped ${deleted} cached files that were not what they stood for`)
    }
  } catch (error) {
    logger.warn("Failed to check the cached build files", error)
  }
}

function readGuardStorage(): Storage | null {
  try {
    return window.sessionStorage
  } catch {
    return null
  }
}

/**
 * Records an automatic reload for `key` and says whether it may happen. With
 * no session storage there is no way to remember the attempt across the
 * reload, so automatic reloads are refused rather than risk a loop.
 */
function consumeReloadGuard(key: string, options?: ReloadGuardOptions) {
  const storage = readGuardStorage()
  if (!storage) {
    return false
  }

  try {
    const { allowed, state } = evaluateReloadGuard(
      parseReloadGuardState(storage.getItem(RELOAD_GUARD_STORAGE_KEY)),
      key,
      Date.now(),
      options,
    )
    if (allowed) {
      storage.setItem(RELOAD_GUARD_STORAGE_KEY, JSON.stringify(state))
    }
    return allowed
  } catch {
    return false
  }
}

async function fetchRemoteBuildInfo(): Promise<AppBuildInfo> {
  const response = await fetch(`${BUILD_INFO_URL}?t=${Date.now()}`, {
    cache: "no-store",
    headers: {
      "Cache-Control": "no-cache",
    },
  })

  if (!response.ok) {
    throw new Error(`build-info.json returned ${response.status}`)
  }

  const value = await response.json() as unknown
  const buildInfo = normalizeBuildInfo(value)
  if (!buildInfo) {
    throw new Error("build-info.json is invalid")
  }

  return buildInfo
}

/** Phones: keep the prompt off the topbar; it docks at the bottom instead. */
function isNarrowViewport() {
  return typeof window !== "undefined" && window.matchMedia("(max-width: 640px)").matches
}

/**
 * The prompt is dismissable ("later"): the build stays flagged in
 * appUpdateState, so the settings App tab keeps offering the update, and
 * the same commit is not prompted again this session.
 */
export function dismissAppUpdatePrompt() {
  toast.dismiss(UPDATE_TOAST_ID)
}

function showAppUpdatePrompt(remote: AppBuildInfo | null) {
  if (remote?.gitCommit && updatePromptCommit === remote.gitCommit) {
    return
  }

  updatePromptCommit = remote?.gitCommit ?? null
  toast.info(translate("core.pwa.updateAvailableTitle"), {
    id: UPDATE_TOAST_ID,
    description: remote?.version
      ? translate("core.pwa.updateAvailableDescriptionWithVersion", { version: remote.version })
      : undefined,
    duration: Number.POSITIVE_INFINITY,
    closeButton: true,
    position: isNarrowViewport() ? "bottom-center" : undefined,
    action: {
      label: translate("core.pwa.updateAction"),
      onClick(event) {
        event.preventDefault()
        void applyAppUpdate()
      },
    },
    cancel: {
      label: translate("core.pwa.laterAction"),
      onClick() {
        dismissAppUpdatePrompt()
      },
    },
  })
}

// --- Chunk-load failures --------------------------------------------------------

/** Says that part of the app could not be loaded; reloading may bring it, at `target` when one was asked for. */
function showChunkErrorPrompt(target?: string) {
  toast.error(translate("core.pwa.chunkErrorTitle"), {
    id: CHUNK_ERROR_TOAST_ID,
    description: translate("core.pwa.chunkErrorDescription"),
    duration: Number.POSITIVE_INFINITY,
    action: {
      label: translate("core.pwa.reloadAction"),
      onClick(event) {
        event.preventDefault()
        void reloadIntoDeployedBuild(target)
      },
    },
  })
}

function showOfflineChunkNotice(target?: string) {
  toast.error(translate("core.pwa.offlineChunkTitle"), {
    id: CHUNK_ERROR_TOAST_ID,
    description: translate("core.pwa.offlineChunkDescription"),
    action: {
      label: translate("core.loadError.retry"),
      onClick(event) {
        if (navigator.onLine) {
          void reloadIntoDeployedBuild(target)
        } else {
          event.preventDefault()
        }
      },
    },
  })
}

/**
 * A lazily-loaded chunk of the running build is gone (a deployment replaced
 * it). Reload into the deployed build once per build and guard window; a
 * route navigation reloads straight into its target. A reader with something
 * to lose is asked first; what they typed does not count when they are leaving
 * the page anyway, but playing music would have gone on. Offline a reload
 * brings nothing: whoever asked for the chunk says so (`reportChunkLoadError`).
 */
function recoverFromChunkLoadError(error: unknown, target?: string) {
  if (reloading || !navigator.onLine) {
    return
  }

  logger.warn("A chunk failed to load", error)
  const wouldLose = target === undefined ? isBusy() : isAppUpdateHeld()
  if (wouldLose || !consumeReloadGuard(`chunk:${currentBuildInfo.gitCommit}`)) {
    showChunkErrorPrompt(target)
    return
  }

  void reloadIntoDeployedBuild(target)
}

/** Tells the reader that something they asked for could not be loaded, unless the page is reloading for it already. */
export function reportChunkLoadError(target?: string) {
  if (reloading) {
    return
  }
  if (navigator.onLine) {
    showChunkErrorPrompt(target)
  } else {
    showOfflineChunkNotice(target)
  }
}

/**
 * For a part of a page that loads when it is asked for: `error` kept it from
 * appearing, be it a chunk that did not come or an error in it.
 */
export function reportLazyPartError(error: unknown) {
  if (isChunkLoadError(error)) {
    reportChunkLoadError()
  } else {
    toast.error(translate("core.pwa.chunkErrorTitle"))
  }
}

const loadedAheadErrors = new WeakSet<Error>()
let loadsAhead = 0

/**
 * Loads a part that nobody has asked for yet; null when it does not come,
 * which is no reason to reload the page or to say anything. Whoever needs the
 * part asks for it again, and then a failure counts.
 */
export async function loadAhead<T>(load: () => Promise<T>): Promise<T | null> {
  loadsAhead += 1
  try {
    return await load()
  } catch (error) {
    if (error instanceof Error) {
      loadedAheadErrors.add(error)
    }
    logger.warn("A part could not be loaded ahead", error)
    return null
  } finally {
    loadsAhead -= 1
  }
}

export function installChunkLoadRecovery(router: Router) {
  // In development Vite reloads the page itself when dependencies change.
  if (!import.meta.env.PROD) {
    return
  }

  // The route being navigated to, while its lazy view is loading: Vite's
  // preload error fires before the router's, and both should land the reader
  // on the page they asked for.
  let pendingNavigation: string | null = null
  router.beforeEach((to) => {
    pendingNavigation = to.fullPath
  })
  // One that throws ends in `onError` only, and one that was overtaken ends
  // after the next has begun.
  const settle = (to: RouteLocationNormalized) => {
    if (pendingNavigation === to.fullPath) {
      pendingNavigation = null
    }
  }
  router.afterEach(settle)
  router.onError((_error, to) => settle(to))

  // Vite reports whatever makes a dynamic import fail, so also an error in the
  // chunk's own code. The event is left alone: the import still rejects, and
  // whoever waits for it deals with that.
  window.addEventListener("vite:preloadError", ({ payload }) => {
    if (!isChunkLoadError(payload)) {
      return
    }
    const target = pendingNavigation ?? undefined
    if (loadsAhead === 0) {
      recoverFromChunkLoadError(payload, target)
      return
    }
    // The event does not say whose import it was; `loadAhead` sees the error right after it.
    setTimeout(() => {
      if (!loadedAheadErrors.has(payload)) {
        recoverFromChunkLoadError(payload, target)
      }
    })
  })
  window.addEventListener("unhandledrejection", (event) => {
    if (!isChunkLoadError(event.reason)) {
      return
    }
    recoverFromChunkLoadError(event.reason)
    if (!navigator.onLine) {
      // Nobody waited for this one, so nobody else says that it is missing.
      reportChunkLoadError()
    }
  })
}

/** vue-router says nothing about a failed navigation once somebody listens, so this does: a link must not look dead. */
export function installNavigationErrorReport(router: Router) {
  router.onError((error, to) => {
    logger.error(`Could not open ${to.path}`, error)
    // The first page of a document has nothing around it; App.vue shows the failure in its place.
    if (reloading || router.currentRoute.value.matched.length === 0) {
      return
    }
    if (isChunkLoadError(error)) {
      reportChunkLoadError(to.fullPath)
      return
    }
    toast.error(translate("core.pageError.openFailedTitle"), {
      action: {
        label: translate("core.loadError.retry"),
        onClick: () => void router.push(to.fullPath),
      },
    })
  })
}
