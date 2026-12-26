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
import { DEFAULT_LOCALE, i18n, isAppLocale, setI18nLocale, type AppLocale, type I18nBundle } from "@/shared/i18n";
import { resolveI18nBundlesForPath } from "@/shared/i18n/bundles";
import { prepareMasterData, preloadInitialRoute } from "@/core/router/preload";
import { openBrowserStorage } from "@/lib/browser-storage";
import { createLogger } from "@/lib/logger";
import { resolvePreMountDark, resolvePreMountLocale } from "@/lib/pre-mount-preferences";
import { registerAccountData } from "@/core/session/account-data";
import { bootstrapSession } from "@/core/session/bootstrap";
import { followEmailVerification } from "@/core/session/email-verification";
import { installSessionSync } from "@/core/session/live-session";
import { accountDataStores } from "@/account-data-stores";
import { HOME_TOOL_URLS } from "@/modules/home/lib/home-trays";
import { recordToolVisit } from "@/modules/home/lib/tool-usage";
import { clearLegacyInheritStorage } from "@/modules/tools/lib/inherit-job-storage"
import {
    installAppUpdateMessaging,
    installChunkLoadRecovery,
    installNavigationErrorReport,
    isAppReloading,
    registerAppServiceWorker,
} from "@/pwa";
import { isRestrictedBrowser } from "@/lib/restricted-browser";
import { installAnalytics } from "@/lib/analytics";

/**
 * Mounting empties #app, but the first page is only there once its chunks and
 * its guard are through: the boot screen of index.html (the skeleton, and the
 * message for when this takes too long) moves out of the way and stays until then.
 */
function keepBootScreenUntil(firstPage: Promise<unknown>) {
    const screen = document.querySelector("[data-boot-screen]")
    if (!screen) {
        return
    }
    document.body.append(screen)
    const remove = () => screen.remove()
    firstPage.then(remove, remove)
}

/**
 * The messages of the reader's language, or of the default one when they
 * cannot be loaded: those come with the page itself. A missing bundle of the
 * first page does not decide that; its navigation runs into it again.
 */
async function loadLocale(locale: AppLocale, bundles: readonly I18nBundle[] = []) {
    try {
        await setI18nLocale(locale, bundles)
    } catch (error) {
        createLogger("boot").error(`Could not load the ${locale} messages`, error)
        await setI18nLocale(locale).catch(() => setI18nLocale(DEFAULT_LOCALE))
    }
}

// First, before any await: the Service Worker probes open windows right after
// it activates and reloads the ones that do not answer (legacy builds).
installAppUpdateMessaging()

async function startBlockPage() {
    // No settings store here, so the persisted locale and theme (or the
    // device's) are read directly: the block page must look right to whoever
    // hits it, in their language, in their colour scheme.
    document.documentElement.classList.toggle("dark", resolvePreMountDark())
    await loadLocale(resolvePreMountLocale())
    createApp(UnsupportedBrowserPage)
        .use(i18n)
        .mount('#app')
}

async function startApp() {
    const app = createApp(App)
    const pinia = createPinia()
    pinia.use(createPersistedState({ storage: openBrowserStorage("localStorage") }))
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
    installNavigationErrorReport(router)
    installAnalytics(router)
    // Feeds the home page's "frequently used" row; kept in this browser only.
    router.afterEach((to, _from, failure) => {
        if (!failure) {
            recordToolVisit(to.path, HOME_TOOL_URLS)
        }
    })
    accountDataStores.forEach(registerAccountData)
    installSessionSync(router)
    followEmailVerification(router)
    // The locale, the first page's chunks and the session do not depend on
    // each other and start together. Only the locale holds the mount back:
    // locales are lazy chunks, and no raw translation keys may ever flash.
    // The session is found out behind the page (see core/session/bootstrap.ts).
    void bootstrapSession()
    const localeReady = loadLocale(
        isAppLocale(settingsStore.locale) ? settingsStore.locale : DEFAULT_LOCALE,
        resolveI18nBundlesForPath(window.location.pathname),
    )
    preloadInitialRoute(router, !!userStore.userId)
    prepareMasterData(router, settingsStore.expectedCatalogRegion)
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
    keepBootScreenUntil(router.isReady())
    app.mount('#app')
    void registerAppServiceWorker()
}

const started = isRestrictedBrowser() ? startBlockPage() : startApp()
started.catch((error) => {
    createLogger("boot").error("The app could not start", error)
    if (!isAppReloading()) {
        // index.html has the message and its retry: they must work without the app.
        window.dispatchEvent(new Event("haruki:boot-failed"))
    }
})
