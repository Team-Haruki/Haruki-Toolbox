import { defineStore } from "pinia"
import { ref, computed, watch } from "vue"
import { DEFAULT_LOCALE, isAppLocale, type AppLocale } from "@/shared/i18n"
import { DEFAULT_SEKAI_ASSET_ENDPOINT, SEKAI_ASSET_ENDPOINT_ROOTS } from "@/shared/sekai/data-sources"
import type { SekaiAssetEndpointPreference } from "@/shared/sekai/types"
import type { SekaiRegion } from "@/types"
import { normalizeSekaiRegion } from "@/lib/sekai-region"
import { isDirectOnlyPath } from "@/core/http/url"

export type SekaiCatalogRegionMode = 'follow' | 'manual'

export type EndpointType = 'direct' | 'cdn'
export type ThemeType = 'light' | 'dark' | 'system'
export type EndpointLatencyStatus = 'pending' | 'ok' | 'failed'
export type EndpointLatencyResult = {
    status: EndpointLatencyStatus
    elapsedMs: number | null
    checkedAt: number | null
}
export type AssetEndpointLatencyStatus = EndpointLatencyStatus
export type AssetEndpointLatencyResult = EndpointLatencyResult

const THEMES: readonly ThemeType[] = ['light', 'dark', 'system']
const SYSTEM_THEME_MEDIA_QUERY = '(prefers-color-scheme: dark)'

export const TIME_ZONE_DISPLAYS = ["local", "server"] as const
/** `local`: the viewer's own zone; `server`: the game server's clock (JST for JP, …). */
export type TimeZoneDisplay = (typeof TIME_ZONE_DISPLAYS)[number]
export const DEFAULT_TIME_ZONE_DISPLAY: TimeZoneDisplay = "local"

export function isTimeZoneDisplay(value: unknown): value is TimeZoneDisplay {
    return (TIME_ZONE_DISPLAYS as readonly unknown[]).includes(value)
}

export const PREFERRED_VOCAL_TYPES = ["sekai", "original"] as const
/** `sekai`: the unit's SEKAI version first; `original`: the original song first. */
export type PreferredVocalType = (typeof PREFERRED_VOCAL_TYPES)[number]
export const DEFAULT_PREFERRED_VOCAL_TYPE: PreferredVocalType = "sekai"

export function isPreferredVocalType(value: unknown): value is PreferredVocalType {
    return (PREFERRED_VOCAL_TYPES as readonly unknown[]).includes(value)
}
const ENDPOINT_TIMEOUT_MS = 5000
const SERVER_ENDPOINT_HEALTH_PATH = '/api/health'
const ENDPOINT_TYPES: EndpointType[] = ['direct', 'cdn']
const ASSET_ENDPOINT_TIMEOUT_MS = 5000
const ASSET_ENDPOINT_PROBE_PATH = '/asset-probe.png'
const ASSET_ENDPOINT_TYPES: SekaiAssetEndpointPreference[] = ['china_cdn', 'global']

function trimTrailingSlashes(value: string): string {
    let end = value.length
    while (end > 0 && value[end - 1] === '/') {
        end -= 1
    }
    return value.slice(0, end)
}

function normalizeEndpointUrl(value: unknown): string {
    if (typeof value !== 'string') {
        return ''
    }

    return trimTrailingSlashes(value.trim())
}

function createEmptyAssetEndpointLatencyResults(): Record<SekaiAssetEndpointPreference, AssetEndpointLatencyResult> {
    return {
        china_cdn: { status: 'pending', elapsedMs: null, checkedAt: null },
        global: { status: 'pending', elapsedMs: null, checkedAt: null },
    }
}

function createEmptyEndpointLatencyResults(): Record<EndpointType, EndpointLatencyResult> {
    return {
        direct: { status: 'pending', elapsedMs: null, checkedAt: null },
        cdn: { status: 'pending', elapsedMs: null, checkedAt: null },
    }
}

/**
 * `global` stays; anything else becomes the China CDN, including a saved
 * `'china'` from the retired China mirror route (its users wanted the China
 * route, so a manual choice keeps pointing at the China one).
 */
export function normalizeAssetEndpointPreference(value: unknown): SekaiAssetEndpointPreference {
    return value === 'global' ? 'global' : DEFAULT_SEKAI_ASSET_ENDPOINT
}

function isAssetEndpointLatencyResult(value: unknown): value is AssetEndpointLatencyResult {
    if (!value || typeof value !== 'object') {
        return false
    }
    const { status, elapsedMs, checkedAt } = value as Record<string, unknown>
    return (status === 'pending' || status === 'ok' || status === 'failed')
        && (elapsedMs === null || typeof elapsedMs === 'number')
        && (checkedAt === null || typeof checkedAt === 'number')
}

/**
 * Another host must be this much faster before pictures move to it. The China
 * CDN fetches the probe from its origin every time, to show whether it can;
 * nearly all pictures come from its cache and arrive sooner than the probe.
 */
const ASSET_ENDPOINT_SWITCH_GAIN_MS = 100

/**
 * The host in use (`current`, or the default on a first visit), unless the
 * other one is clearly faster or the only one that answers: every picture a
 * visitor has cached comes from the host in use, and changing over loads them
 * all again.
 */
export function chooseAssetEndpoint(
    results: Readonly<Record<SekaiAssetEndpointPreference, AssetEndpointLatencyResult>>,
    current: SekaiAssetEndpointPreference | null,
): SekaiAssetEndpointPreference {
    const elapsedOf = (type: SekaiAssetEndpointPreference) =>
        results[type].status === 'ok' ? results[type].elapsedMs ?? Infinity : Infinity
    const kept = current ?? DEFAULT_SEKAI_ASSET_ENDPOINT
    return ASSET_ENDPOINT_TYPES.find((type) =>
        type !== kept && elapsedOf(type) + ASSET_ENDPOINT_SWITCH_GAIN_MS < elapsedOf(kept)) ?? kept
}

/** Saved latency results for today's routes only (drops a retired route's entry). */
export function normalizeAssetEndpointLatencyResults(
    value: unknown,
): Record<SekaiAssetEndpointPreference, AssetEndpointLatencyResult> {
    const results = createEmptyAssetEndpointLatencyResults()
    if (!value || typeof value !== 'object') {
        return results
    }
    const saved = value as Record<string, unknown>
    for (const type of ASSET_ENDPOINT_TYPES) {
        const entry = saved[type]
        if (isAssetEndpointLatencyResult(entry)) {
            results[type] = { status: entry.status, elapsedMs: entry.elapsedMs, checkedAt: entry.checkedAt }
        }
    }
    return results
}

function hasOnlyAssetEndpointKeys(value: unknown): boolean {
    if (!value || typeof value !== 'object') {
        return false
    }
    const keys = Object.keys(value)
    return keys.length === ASSET_ENDPOINT_TYPES.length
        && keys.every((key) => (ASSET_ENDPOINT_TYPES as string[]).includes(key))
}

export const useSettingsStore = defineStore("settings", () => {
    const directEndpoint = computed(() => normalizeEndpointUrl(import.meta.env.VITE_HARUKI_TOOLBOX_DIRECT_URL))
    const cdnEndpoint = computed(() => normalizeEndpointUrl(import.meta.env.VITE_HARUKI_TOOLBOX_CDN_URL))
    const preferredEndpoint = ref<EndpointType>('direct')
    const endpointLatencyMeasuredAt = ref<number | null>(null)
    const endpointLatencyChecking = ref(false)
    const endpointLatencyResults = ref<Record<EndpointType, EndpointLatencyResult>>(createEmptyEndpointLatencyResults())
    const preferredAssetEndpoint = ref<SekaiAssetEndpointPreference>(DEFAULT_SEKAI_ASSET_ENDPOINT)
    const assetEndpointManuallySelected = ref(false)
    const assetEndpointLatencyMeasuredAt = ref<number | null>(null)
    const assetEndpointLatencyChecking = ref(false)
    const assetEndpointLatencyResults = ref<Record<SekaiAssetEndpointPreference, AssetEndpointLatencyResult>>(
        createEmptyAssetEndpointLatencyResults(),
    )
    const theme = ref<ThemeType>('system')
    const locale = ref<AppLocale>(DEFAULT_LOCALE)
    const reducedVisualEffects = ref(false)
    // Distinguishes an explicit user choice from the untouched default so
    // low-end devices can opt into reduced effects automatically.
    const reducedVisualEffectsUserSet = ref(false)
    const hideGameUserId = ref(false)
    // Which vocal version a play button starts with; a song without it plays its first version.
    const preferredVocalType = ref<PreferredVocalType>(DEFAULT_PREFERRED_VOCAL_TYPE)
    // Which clock catalog timestamps are printed in (the switch next to them sets it).
    const timeZoneDisplay = ref<TimeZoneDisplay>(DEFAULT_TIME_ZONE_DISPLAY)
    const showUnreleasedContent = ref(false)
    const blurUnreleasedContent = ref(true)
    const sekaiCatalogRegion = ref<SekaiRegion>('jp')
    // "follow": catalog pages use the selected game account's server and fall
    // back to sekaiCatalogRegion when no account is available. "manual": always
    // use sekaiCatalogRegion.
    const sekaiCatalogRegionMode = ref<SekaiCatalogRegionMode>('follow')
    const selectedGameAccountKey = ref<string | null>(null)
    // The server "follow" last resolved to. A new tab opens its page before it
    // knows the account, and would otherwise load the wrong server first.
    const followedAccountRegion = ref<SekaiRegion | null>(null)
    /** The server catalog pages most likely open with, for a start-up that does not know the account yet. */
    const expectedCatalogRegion = computed(() =>
        (sekaiCatalogRegionMode.value === 'follow' ? followedAccountRegion.value : null) ?? sekaiCatalogRegion.value)
    const hasDirectEndpoint = computed(() => directEndpoint.value !== '')
    const hasCdnEndpoint = computed(() => cdnEndpoint.value !== '')

    function resolveAvailableEndpoint(type: EndpointType): EndpointType {
        if (type === 'cdn' && hasCdnEndpoint.value) {
            return 'cdn'
        }

        if (hasDirectEndpoint.value) {
            return 'direct'
        }

        if (hasCdnEndpoint.value) {
            return 'cdn'
        }

        return type
    }

    function getEndpointUrl(type: EndpointType): string {
        if (type === 'cdn') {
            return cdnEndpoint.value
        }
        return directEndpoint.value
    }

    const resolvedPreferredEndpoint = computed(() => resolveAvailableEndpoint(preferredEndpoint.value))
    const currentEndpoint = computed(() => {
        return getEndpointUrl(resolvedPreferredEndpoint.value)
    })
    /** The API host of one request: the selected endpoint, or the direct one for paths that must not pass the CDN. */
    function resolveApiBaseUrl(path: string): string {
        return isDirectOnlyPath(path) && hasDirectEndpoint.value ? directEndpoint.value : currentEndpoint.value
    }

    const currentAssetEndpoint = computed(() => normalizeAssetEndpointPreference(preferredAssetEndpoint.value))

    function setPreferredEndpoint(type: EndpointType) {
        preferredEndpoint.value = resolveAvailableEndpoint(type)
    }
    function setPreferredAssetEndpoint(type: SekaiAssetEndpointPreference, manual = true) {
        preferredAssetEndpoint.value = normalizeAssetEndpointPreference(type)
        if (manual) {
            assetEndpointManuallySelected.value = true
        }
    }
    function getAssetEndpointUrl(type: SekaiAssetEndpointPreference): string {
        return SEKAI_ASSET_ENDPOINT_ROOTS[type]
    }
    function resetAssetEndpointPreference() {
        preferredAssetEndpoint.value = DEFAULT_SEKAI_ASSET_ENDPOINT
        assetEndpointManuallySelected.value = false
        assetEndpointLatencyMeasuredAt.value = null
        assetEndpointLatencyResults.value = createEmptyAssetEndpointLatencyResults()
    }
    function setTheme(newTheme: ThemeType) {
        theme.value = newTheme
        applyTheme(newTheme)
    }
    function setLocale(newLocale: AppLocale) {
        locale.value = newLocale
    }
    function setReducedVisualEffects(enabled: boolean) {
        reducedVisualEffects.value = enabled
        reducedVisualEffectsUserSet.value = true
        applyReducedVisualEffects(enabled)
    }

    function isLowEndDevice(): boolean {
        if (typeof navigator === "undefined") {
            return false
        }
        const cores = navigator.hardwareConcurrency
        const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory
        return (cores != null && cores <= 4) || (memory != null && memory <= 4)
    }
    function setHideGameUserId(enabled: boolean) {
        hideGameUserId.value = enabled
    }
    function setTimeZoneDisplay(value: TimeZoneDisplay) {
        timeZoneDisplay.value = isTimeZoneDisplay(value) ? value : DEFAULT_TIME_ZONE_DISPLAY
    }
    function setPreferredVocalType(value: PreferredVocalType) {
        preferredVocalType.value = isPreferredVocalType(value) ? value : DEFAULT_PREFERRED_VOCAL_TYPE
    }
    function setShowUnreleasedContent(enabled: boolean) {
        showUnreleasedContent.value = enabled
    }
    function setBlurUnreleasedContent(enabled: boolean) {
        blurUnreleasedContent.value = enabled
    }
    function setSekaiCatalogRegion(region: SekaiRegion) {
        sekaiCatalogRegion.value = normalizeSekaiRegion(region) ?? 'jp'
        sekaiCatalogRegionMode.value = 'manual'
    }
    function setSekaiCatalogRegionFollowAccount() {
        sekaiCatalogRegionMode.value = 'follow'
    }
    function setSelectedGameAccountKey(key: string | null) {
        selectedGameAccountKey.value = key
    }
    function setFollowedAccountRegion(region: SekaiRegion | null) {
        followedAccountRegion.value = region
    }
    /** Drops what names the account that was signed in; part of ending a session. */
    function forgetAccount() {
        selectedGameAccountKey.value = null
        followedAccountRegion.value = null
    }
    function applyTheme(themeValue: ThemeType) {
        const root = document.documentElement
        if (themeValue === 'system') {
            const prefersDark = window.matchMedia(SYSTEM_THEME_MEDIA_QUERY).matches
            root.classList.toggle('dark', prefersDark)
        } else {
            root.classList.toggle('dark', themeValue === 'dark')
        }
    }
    function applyReducedVisualEffects(enabled: boolean) {
        document.documentElement.classList.toggle('reduced-visual-effects', enabled)
    }
    let themeListenerInitialized = false
    let visualEffectsWatched = false
    let themeMediaQuery: MediaQueryList | null = null
    let assetEndpointPreferenceInitialized = false
    const handleThemeChange = () => {
        if (theme.value === 'system') {
            applyTheme('system')
        }
    }
    function initTheme() {
        applyTheme(theme.value)
        if (!themeListenerInitialized) {
            themeListenerInitialized = true
            // Another tab can change it too (sync-tabs.ts).
            watch(theme, applyTheme)
            themeMediaQuery = window.matchMedia(SYSTEM_THEME_MEDIA_QUERY)
            themeMediaQuery.removeEventListener('change', handleThemeChange)
            themeMediaQuery.addEventListener('change', handleThemeChange)
        }
    }
    function initVisualEffects() {
        // Default reduced effects on for low-end hardware unless the user has
        // made an explicit choice; the toggle in settings still wins.
        if (!reducedVisualEffectsUserSet.value && !reducedVisualEffects.value && isLowEndDevice()) {
            reducedVisualEffects.value = true
        }
        applyReducedVisualEffects(reducedVisualEffects.value)
        if (!visualEffectsWatched) {
            visualEffectsWatched = true
            watch(reducedVisualEffects, applyReducedVisualEffects)
        }
    }
    /** Repairs values restored from storage (older versions, hand edits) or saved by another tab. */
    function normalize() {
        theme.value = THEMES.includes(theme.value) ? theme.value : 'system'
        locale.value = isAppLocale(locale.value) ? locale.value : DEFAULT_LOCALE
        preferredEndpoint.value = preferredEndpoint.value === 'cdn' ? 'cdn' : 'direct'
        preferredVocalType.value = isPreferredVocalType(preferredVocalType.value) ? preferredVocalType.value : DEFAULT_PREFERRED_VOCAL_TYPE
        timeZoneDisplay.value = isTimeZoneDisplay(timeZoneDisplay.value) ? timeZoneDisplay.value : DEFAULT_TIME_ZONE_DISPLAY
        sekaiCatalogRegion.value = normalizeSekaiRegion(sekaiCatalogRegion.value) ?? 'jp'
        sekaiCatalogRegionMode.value = sekaiCatalogRegionMode.value === 'manual' ? 'manual' : 'follow'
        followedAccountRegion.value = normalizeSekaiRegion(followedAccountRegion.value)
        selectedGameAccountKey.value = typeof selectedGameAccountKey.value === 'string' ? selectedGameAccountKey.value : null

        // Saved settings may name a retired route (`'china'`): move them to
        // today's routes. The manual-choice flag is kept as it is.
        const normalizedAssetEndpoint = normalizeAssetEndpointPreference(preferredAssetEndpoint.value)
        if (preferredAssetEndpoint.value !== normalizedAssetEndpoint) {
            preferredAssetEndpoint.value = normalizedAssetEndpoint
            assetEndpointLatencyMeasuredAt.value = null
        }
        if (!hasOnlyAssetEndpointKeys(assetEndpointLatencyResults.value)) {
            assetEndpointLatencyResults.value = normalizeAssetEndpointLatencyResults(assetEndpointLatencyResults.value)
            assetEndpointLatencyMeasuredAt.value = null
        }
    }
    async function initAssetEndpointPreference() {
        if (assetEndpointPreferenceInitialized) {
            return
        }
        assetEndpointPreferenceInitialized = true

        // Re-test once per full page load; the fastest endpoint is applied
        // only while the user has never made a manual choice — a persisted
        // manual selection must survive reloads.
        await measureAssetEndpointLatencies(true)
    }
    async function measureEndpointLatencies() {
        if (endpointLatencyChecking.value) {
            return
        }

        endpointLatencyChecking.value = true
        endpointLatencyResults.value = createEmptyEndpointLatencyResults()
        try {
            const results = await Promise.all(ENDPOINT_TYPES.map(async (type) => {
                const url = getEndpointUrl(type)
                return {
                    type,
                    result: url
                        ? await measureEndpointLatency(url)
                        : { status: 'failed' as const, elapsedMs: null, checkedAt: Date.now() },
                }
            }))
            endpointLatencyResults.value = results.reduce((acc, item) => {
                acc[item.type] = item.result
                return acc
            }, createEmptyEndpointLatencyResults())
            endpointLatencyMeasuredAt.value = Date.now()
        } finally {
            endpointLatencyChecking.value = false
        }
    }
    async function measureAssetEndpointLatencies(applyFastest = false) {
        if (assetEndpointLatencyChecking.value) {
            return
        }

        assetEndpointLatencyChecking.value = true
        const measuredBefore = assetEndpointLatencyMeasuredAt.value != null
        assetEndpointLatencyResults.value = createEmptyAssetEndpointLatencyResults()
        try {
            const results = await Promise.all(ASSET_ENDPOINT_TYPES.map(async (type) => ({
                type,
                result: await measureAssetEndpointLatency(SEKAI_ASSET_ENDPOINT_ROOTS[type]),
            })))
            assetEndpointLatencyResults.value = results.reduce((acc, item) => {
                acc[item.type] = item.result
                return acc
            }, createEmptyAssetEndpointLatencyResults())
            assetEndpointLatencyMeasuredAt.value = Date.now()
            if (applyFastest && !assetEndpointManuallySelected.value) {
                const current = measuredBefore ? preferredAssetEndpoint.value : null
                setPreferredAssetEndpoint(chooseAssetEndpoint(assetEndpointLatencyResults.value, current), false)
            }
        } finally {
            assetEndpointLatencyChecking.value = false
        }
    }
    return {
        directEndpoint,
        cdnEndpoint,
        hasDirectEndpoint,
        hasCdnEndpoint,
        preferredEndpoint,
        resolvedPreferredEndpoint,
        currentEndpoint,
        resolveApiBaseUrl,
        endpointLatencyMeasuredAt,
        endpointLatencyChecking,
        endpointLatencyResults,
        preferredAssetEndpoint,
        currentAssetEndpoint,
        assetEndpointManuallySelected,
        assetEndpointLatencyMeasuredAt,
        assetEndpointLatencyChecking,
        assetEndpointLatencyResults,
        theme,
        locale,
        reducedVisualEffects,
        reducedVisualEffectsUserSet,
        hideGameUserId,
        preferredVocalType,
        timeZoneDisplay,
        showUnreleasedContent,
        blurUnreleasedContent,
        sekaiCatalogRegion,
        sekaiCatalogRegionMode,
        selectedGameAccountKey,
        followedAccountRegion,
        expectedCatalogRegion,
        getEndpointUrl,
        getAssetEndpointUrl,
        setPreferredEndpoint,
        setPreferredAssetEndpoint,
        resetAssetEndpointPreference,
        setTheme,
        setLocale,
        setReducedVisualEffects,
        setHideGameUserId,
        setPreferredVocalType,
        setTimeZoneDisplay,
        setShowUnreleasedContent,
        setBlurUnreleasedContent,
        setSekaiCatalogRegion,
        setSekaiCatalogRegionFollowAccount,
        setSelectedGameAccountKey,
        setFollowedAccountRegion,
        forgetAccount,
        initTheme,
        initVisualEffects,
        normalize,
        initAssetEndpointPreference,
        measureEndpointLatencies,
        measureAssetEndpointLatencies,
    }
}, {
    persist: {
        pick: [
            'preferredEndpoint',
            'endpointLatencyMeasuredAt',
            'endpointLatencyResults',
            'preferredAssetEndpoint',
            'assetEndpointManuallySelected',
            'assetEndpointLatencyMeasuredAt',
            'assetEndpointLatencyResults',
            'theme',
            'locale',
            'reducedVisualEffects',
            'reducedVisualEffectsUserSet',
            'hideGameUserId',
            'preferredVocalType',
            'timeZoneDisplay',
            'showUnreleasedContent',
            'blurUnreleasedContent',
            'sekaiCatalogRegion',
            'sekaiCatalogRegionMode',
            'selectedGameAccountKey',
            'followedAccountRegion',
        ],
        afterHydrate: ({ store }) => {
            store.normalize()
        },
    }
})

async function measureEndpointLatency(rootUrl: string): Promise<EndpointLatencyResult> {
    const startedAt = performance.now()
    try {
        const response = await fetch(`${trimTrailingSlashes(rootUrl)}${SERVER_ENDPOINT_HEALTH_PATH}`, {
            method: 'GET',
            mode: 'no-cors',
            cache: 'no-store',
            credentials: 'omit',
            signal: AbortSignal.timeout(ENDPOINT_TIMEOUT_MS),
        })
        if (response.type !== 'opaque' && !response.ok) {
            throw new Error(`Health check failed with HTTP ${response.status}`)
        }
        return {
            status: 'ok',
            elapsedMs: Math.max(1, Math.round(performance.now() - startedAt)),
            checkedAt: Date.now(),
        }
    } catch {
        return {
            status: 'failed',
            elapsedMs: null,
            checkedAt: Date.now(),
        }
    }
}

async function measureAssetEndpointLatency(rootUrl: string): Promise<AssetEndpointLatencyResult> {
    const startedAt = performance.now()
    try {
        await fetch(buildAssetEndpointProbeUrl(rootUrl), {
            method: 'GET',
            mode: 'no-cors',
            cache: 'no-store',
            credentials: 'omit',
            signal: AbortSignal.timeout(ASSET_ENDPOINT_TIMEOUT_MS),
        })
        return {
            status: 'ok',
            elapsedMs: Math.max(1, Math.round(performance.now() - startedAt)),
            checkedAt: Date.now(),
        }
    } catch {
        return {
            status: 'failed',
            elapsedMs: null,
            checkedAt: Date.now(),
        }
    }
}

export function buildAssetEndpointProbeUrl(rootUrl: string, cacheKey = Date.now()): string {
    const url = new URL(`${trimTrailingSlashes(rootUrl)}${ASSET_ENDPOINT_PROBE_PATH}`)
    url.searchParams.set('_latency', String(cacheKey))
    return url.toString()
}
