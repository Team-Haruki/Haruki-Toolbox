import './style.css'
import App from './App.vue'
import UnsupportedBrowserPage from "@/shared/components/UnsupportedBrowserPage.vue"
import router from "@/core/router"
import { createApp } from 'vue'
import { watch } from "vue"
import { createPinia } from 'pinia'
import { createPersistedState } from "pinia-plugin-persistedstate";
import { useUserStore } from "@/shared/stores/user";
import { useSettingsStore } from "@/shared/stores/settings";
import { syncStoresAcrossTabs } from "@/shared/stores/sync-tabs";
import { setupInterceptors } from "@/core/http/interceptors";
import { DEFAULT_LOCALE, i18n, isAppLocale, setI18nLocale } from "@/shared/i18n";
import { resolveI18nBundlesForPath } from "@/shared/i18n/bundles";
import { preloadInitialRoute } from "@/core/router/preload";
import { resolvePreMountDark, resolvePreMountLocale } from "@/lib/pre-mount-preferences";
import { bootstrapUserSettingsFromKratosSession } from "@/core/session/bootstrap";
import { currentKratosSessionGeneration, rememberKratosSessionState } from "@/core/session/assurance";
import { HOME_TOOL_URLS } from "@/modules/home/lib/home-trays";
import { recordToolVisit } from "@/modules/home/lib/tool-usage";
import { installAppUpdateMessaging, installChunkLoadRecovery, registerAppServiceWorker } from "@/pwa";
import { isRestrictedBrowser } from "@/lib/restricted-browser";
import { configureAnalytics } from "@/lib/analytics";

/** Longest the splash waits for the session bootstrap before mounting anyway. */
const SESSION_BOOTSTRAP_WAIT_MS = 4000

// First, before any await: the Service Worker probes open windows right after
// it activates and reloads the ones that do not answer (legacy builds).
installAppUpdateMessaging()

// The first page view, sent before the router runs (index.html used to send it);
// its address never carries a device ?user_code= or an OAuth challenge.
configureAnalytics()

if (isRestrictedBrowser()) {
    // No settings store here, so the persisted locale and theme (or the
    // device's) are read directly: the block page must look right to whoever
    // hits it, in their language, in their colour scheme.
    document.documentElement.classList.toggle("dark", resolvePreMountDark())
    await setI18nLocale(resolvePreMountLocale())
    createApp(UnsupportedBrowserPage)
        .use(i18n)
        .mount('#app')
} else {
    const app = createApp(App)
    const pinia = createPinia()
    pinia.use(createPersistedState())
    pinia.use(syncStoresAcrossTabs)
    app.use(pinia)
    const userStore = useUserStore()
    const settingsStore = useSettingsStore()
    settingsStore.initTheme()
    settingsStore.initVisualEffects()
    void settingsStore.initAssetEndpointPreference()
    setupInterceptors(router)
    installChunkLoadRecovery(router)
    // Feeds the home page's "frequently used" row; kept in this browser only.
    router.afterEach((to, _from, failure) => {
        if (!failure) {
            recordToolVisit(to.path, HOME_TOOL_URLS)
        }
    })
    userStore.checkExpiration()
    // The locale, the first page's chunks and the session do not depend on
    // each other: they start together, and the splash lasts as long as the
    // slowest instead of their sum. Locales are lazy chunks; the active one
    // must be loaded before mount so no raw translation keys ever flash.
    const localeReady = setI18nLocale(
        isAppLocale(settingsStore.locale) ? settingsStore.locale : DEFAULT_LOCALE,
        resolveI18nBundlesForPath(window.location.pathname),
    )
    preloadInitialRoute(router, userStore.isLoggedIn)
    watch(
        () => settingsStore.locale,
        (locale) => {
            if (isAppLocale(locale)) {
                void setI18nLocale(locale)
            }
        },
        { immediate: false }
    )
    const hadCachedUserContext = userStore.isLoggedIn || !!userStore.userId
    const bootstrapSessionGeneration = currentKratosSessionGeneration()
    const sessionBootstrap = bootstrapUserSettingsFromKratosSession().then(
        ({ sessionUser, fullUser, hasKratosSession, sessionState }) => {
            if (sessionState) {
                // Kratos was asked directly: the sign-in page and the admin
                // guard reuse the answer (a session still owing its second
                // factor, or the level it reached). Not after a sign-out
                // that happened while this was still waiting: the answer is
                // then about the session that ended.
                rememberKratosSessionState(sessionState, bootstrapSessionGeneration)
            }
            if (fullUser) {
                userStore.clearUser()
                userStore.setUser(fullUser)
                userStore.setSessionActive(true)
                userStore.setSettingsSyncState("synced")
            } else if (sessionUser) {
                // The `whoami` fallback is intentionally partial, so keep cached toolbox fields
                // until the post-login settings sync can refresh them.
                userStore.setUser(sessionUser, { resetExpiration: false })
                userStore.setSessionActive(true)
                userStore.setSettingsSyncState("loading")
            } else if (hasKratosSession === false) {
                userStore.clearUser()
            } else {
                userStore.setSessionActive(false)
            }
        },
        () => {
            if (!hadCachedUserContext) {
                userStore.clearUser()
            }
        },
    )
    // The bootstrap talks to the backend before first paint, with a 60s
    // request timeout and a retry behind it. Cap the wait: past this the app
    // mounts with whatever context is cached and the result is applied when
    // it lands (App.vue reacts to the store), so an unreachable backend costs
    // a late sync rather than a blank splash for minutes.
    await localeReady
    await Promise.race([
        sessionBootstrap,
        new Promise<void>((resolve) => setTimeout(resolve, SESSION_BOOTSTRAP_WAIT_MS)),
    ])
    app.use(i18n)
    app.use(router)
    app.mount('#app')
    void registerAppServiceWorker()
}
