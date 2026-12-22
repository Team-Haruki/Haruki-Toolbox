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
import { registerAccountData } from "@/core/session/account-data";
import { bootstrapSession } from "@/core/session/bootstrap";
import { installSessionSync } from "@/core/session/live-session";
import { accountDataStores } from "@/account-data-stores";
import { HOME_TOOL_URLS } from "@/modules/home/lib/home-trays";
import { recordToolVisit } from "@/modules/home/lib/tool-usage";
import { clearLegacyInheritStorage } from "@/modules/tools/lib/inherit-job-storage";
import { installAppUpdateMessaging, installChunkLoadRecovery, registerAppServiceWorker } from "@/pwa";
import { isRestrictedBrowser } from "@/lib/restricted-browser";
import { configureAnalytics } from "@/lib/analytics";

/**
 * Mounting empties #app, but the first page is only there once its chunks and
 * its guard are through: the skeleton of index.html moves out of the way and
 * stays until then.
 */
function keepSkeletonUntil(firstPage: Promise<unknown>) {
    const skeleton = document.querySelector("[data-boot-skeleton]")
    if (!skeleton) {
        return
    }
    document.body.append(skeleton)
    const remove = () => skeleton.remove()
    firstPage.then(remove, remove)
}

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
    clearLegacyInheritStorage()
    // Feeds the home page's "frequently used" row; kept in this browser only.
    router.afterEach((to, _from, failure) => {
        if (!failure) {
            recordToolVisit(to.path, HOME_TOOL_URLS)
        }
    })
    accountDataStores.forEach(registerAccountData)
    installSessionSync(router)
    // The locale, the first page's chunks and the session do not depend on
    // each other and start together. Only the locale holds the mount back:
    // locales are lazy chunks, and no raw translation keys may ever flash.
    // The session is found out behind the page (see core/session/bootstrap.ts).
    void bootstrapSession()
    const localeReady = setI18nLocale(
        isAppLocale(settingsStore.locale) ? settingsStore.locale : DEFAULT_LOCALE,
        resolveI18nBundlesForPath(window.location.pathname),
    )
    preloadInitialRoute(router, !!userStore.userId)
    watch(
        () => settingsStore.locale,
        (locale) => {
            if (isAppLocale(locale)) {
                void setI18nLocale(locale)
            }
        },
        { immediate: false }
    )
    await localeReady
    app.use(i18n)
    app.use(router)
    keepSkeletonUntil(router.isReady())
    app.mount('#app')
    void registerAppServiceWorker()
}
