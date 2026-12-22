import { computed, ref, watch } from "vue"
import { toast } from "vue-sonner"
import { useI18n } from "vue-i18n"
import { currentSessionEpoch } from "@/core/session/local-session"
import { useSettingsStore } from "@/shared/stores/settings"
import { useUserStore } from "@/shared/stores/user"
import { copyTextToClipboard, isClipboardSupported } from "@/lib/clipboard"
import { extractErrorMessage } from "@/lib/error-utils"
import { isSekaiRegion } from "@/lib/sekai-region"
import { isVerifiedQQBinding } from "@/lib/social-platform"
import { TranslatedError } from "@/lib/translated-error"
import { generateIOSUploadCode } from "@/modules/user-settings/api/ios-upload-code"
import {
  CHUNK_SIZE_MIN,
  IOS_MODULE_EXTENSION_MAP,
  IOS_URI_SCHEMES,
  IOS_DATA_TYPE_OPTIONS,
  REGION_OPTIONS,
  SOFTWARE_OPTIONS,
  UPLOAD_MODE_OPTIONS,
  isApplePlatform,
  isIOSUploadDataType,
  isMySekaiUploadType,
  normalizeChunkSize,
  type ClientSoftware,
  type EndpointType,
  type IOSUploadDataType,
  type RegionType,
  type UploadMode,
} from "@/modules/tools/lib/ios-module-meta"

export function useIOSModuleGenerator() {
  const { t } = useI18n()
  const userStore = useUserStore()
  const settingsStore = useSettingsStore()

  const selectedSoftware = ref<ClientSoftware>("surge")
  const selectedEndpoint = ref<EndpointType>(settingsStore.resolvedPreferredEndpoint)
  const selectedMode = ref<UploadMode>("script")
  const selectedRegions = ref<RegionType[]>(["jp"])
  const selectedDataTypes = ref<IOSUploadDataType[]>(["suite"])
  const chunkSize = ref<number>(CHUNK_SIZE_MIN)
  // Script uploads post a phone notification after each upload. On unless
  // turned off here; the module also exposes it as an argument in the app.
  const uploadNotifications = ref(true)
  // Script mode notifies in every app. In proxy mode each module adds a small
  // script that reads the upload result from the toolbox's response.
  // Stash's override carries that script too (it posts nothing if it never
  // runs), but the switch stays hidden for Stash until the script is verified
  // on a device: Stash's docs do not say which URL a script sees after a
  // transparent rewrite.
  const supportsUploadNotifications = computed(() =>
    selectedMode.value === "script" || selectedSoftware.value !== "stash"
  )
  // Quantumult X has no module arguments: the switch can only be changed by
  // installing the module again from a new URL.
  const uploadNotificationsNeedReinstall = computed(() => selectedSoftware.value === "qx")
  const isGeneratingCode = ref(false)

  const softwareOptions = computed(() =>
    SOFTWARE_OPTIONS.map((option) => ({
      value: option.value,
      label: t(`tools.iosModules.software.${option.value}`),
    }))
  )
  const endpointOptions = computed(() =>
    [
      settingsStore.hasDirectEndpoint ? { value: "direct" as const, key: "direct" } : null,
      settingsStore.hasCdnEndpoint ? { value: "cdn" as const, key: "cdn" } : null,
    ]
      .filter((option): option is { value: EndpointType; key: EndpointType } => option !== null)
      .map((option) => ({
        value: option.value,
        label: t(`tools.iosModules.endpointOptions.${option.key}`),
      }))
  )
  const modeOptions = computed(() =>
    UPLOAD_MODE_OPTIONS.map((option) => ({
      value: option.value,
      label: t(`tools.iosModules.modeOptions.${option.value}`),
    }))
  )
  const regionOptions = computed(() =>
    REGION_OPTIONS.map((option) => ({
      value: option.value,
      label: t(`tools.iosModules.region.${option.value}`),
    }))
  )
  // MySekai upload types require a verified QQ on the HarukiBot social
  // binding — hidden entirely (and deselected) without one.
  const hasVerifiedQQ = computed(() => isVerifiedQQBinding(userStore.socialPlatformInfo))

  const dataTypeOptions = computed(() =>
    IOS_DATA_TYPE_OPTIONS
      .filter((option) => hasVerifiedQQ.value || !isMySekaiUploadType(option.value))
      .map((option) => ({
        value: option.value,
        label: t(`tools.iosModules.dataTypes.${option.value}.label`),
      }))
  )

  watch(
    hasVerifiedQQ,
    (verified) => {
      if (verified) {
        return
      }
      const next = selectedDataTypes.value.filter((item) => !isMySekaiUploadType(item))
      if (next.length !== selectedDataTypes.value.length) {
        selectedDataTypes.value = next.length > 0 ? next : ["suite"]
      }
    },
    { immediate: true },
  )

  // Whoever has the code can upload for its account: it shows for a confirmed
  // session only, not for the account this tab remembers.
  const uploadCode = computed(() => (userStore.isLoggedIn ? userStore.iosUploadCode : null))
  const hasUploadCode = computed(() => !!uploadCode.value)
  // A new code replaces the old one, so "generate" must not be offered while
  // nobody knows whether there is one: the account's record says so.
  const isUploadCodeUnknown = computed(() => userStore.isLoggedIn && userStore.settingsSyncState === "failed")

  /** Asks for the account's record again: App.vue fetches it in this state. */
  function reloadAccount() {
    userStore.setSettingsSyncState("loading")
  }

  const isCnRestricted = computed(() => {
    const hasMysekaiType = selectedDataTypes.value.some((item) => isMySekaiUploadType(item))
    const hasCn = selectedRegions.value.includes("cn")
    return hasMysekaiType && hasCn && userStore.allowCNMysekai !== true
  })

  const isQxScriptWarning = computed(() => selectedSoftware.value === "qx" && selectedMode.value === "script")

  const finalDataTypes = computed(() => selectedDataTypes.value)

  const moduleUrl = computed(() => {
    if (!hasUploadCode.value || selectedRegions.value.length === 0 || finalDataTypes.value.length === 0 || isCnRestricted.value) {
      return null
    }

    const baseUrl = settingsStore.getEndpointUrl(selectedEndpoint.value)
    if (!baseUrl) {
      return null
    }
    const regions = selectedRegions.value.join("-")
    const dataTypes = finalDataTypes.value.join("-")
    const ext = IOS_MODULE_EXTENSION_MAP[selectedSoftware.value]

    let url = `${baseUrl}/ios/module/${uploadCode.value}/${regions}-haruki-toolbox-${dataTypes}.${ext}`
    url += `?mode=${selectedMode.value}&endpoint=${selectedEndpoint.value}`

    if (selectedMode.value === "script") {
      url += `&chunk=${chunkSize.value}`
    }
    if (supportsUploadNotifications.value && !uploadNotifications.value) {
      url += "&notify=false"
    }

    return url
  })

  const scriptUrl = computed(() => {
    if (!hasUploadCode.value || isCnRestricted.value) return null

    const baseUrl = settingsStore.getEndpointUrl(selectedEndpoint.value)
    if (!baseUrl) return null
    const notify = uploadNotifications.value ? "" : "&notify=false"
    return `${baseUrl}/ios/script/${uploadCode.value}/haruki-toolbox.js?chunk=${chunkSize.value}&endpoint=${selectedEndpoint.value}${notify}`
  })

  const canInstall = computed(() => {
    return hasUploadCode.value &&
      selectedRegions.value.length > 0 &&
      finalDataTypes.value.length > 0 &&
      !isCnRestricted.value &&
      !isQxScriptWarning.value
  })

  /**
   * Requests a fresh upload code. Rejects on failure (the regenerate confirm
   * dialog shows why and stays open); the first-time button wraps it with a
   * toast instead.
   */
  async function requestUploadCode() {
    const userId = userStore.userId
    if (!userId) {
      throw new TranslatedError(t("tools.iosModules.toast.loginRequired"))
    }

    const epoch = currentSessionEpoch()
    isGeneratingCode.value = true
    try {
      const code = await generateIOSUploadCode(userId)
      // It belongs to an account that is not the one on this page any more.
      if (epoch !== currentSessionEpoch()) return
      userStore.setIOSUploadCode(code)
      toast.success(t("tools.iosModules.toast.generateCodeSuccess"), { id: "ios-upload-code" })
    } finally {
      isGeneratingCode.value = false
    }
  }

  async function generateCode() {
    if (!userStore.userId) {
      toast.warning(t("tools.iosModules.toast.loginRequired"))
      return
    }
    if (isGeneratingCode.value) return

    try {
      await requestUploadCode()
    } catch (error: unknown) {
      toast.error(t("tools.iosModules.toast.generateCodeFailedTitle"), {
        description: extractErrorMessage(error, t("tools.iosModules.toast.generateCodeFailedFallback")),
      })
    }
  }

  /** The confirmed regenerate: same request, but failures propagate to the dialog. */
  async function regenerateCode() {
    if (isGeneratingCode.value) return
    await requestUploadCode()
  }

  // One toast slot for every copy button: repeated clicks replace the toast
  // instead of stacking a column of identical "copied" messages.
  const COPY_TOAST_ID = "ios-module-copy"

  async function copyToClipboard(text: string, label: string) {
    if (!text) {
      toast.error(t("tools.iosModules.toast.copyEmpty"), { id: COPY_TOAST_ID })
      return
    }

    if (!isClipboardSupported()) {
      toast.error(t("tools.iosModules.toast.clipboardUnsupported"), { id: COPY_TOAST_ID })
      return
    }

    if (await copyTextToClipboard(text)) {
      toast.success(t("tools.iosModules.toast.copySuccess", { label }), { id: COPY_TOAST_ID })
      return
    }

    toast.error(t("tools.iosModules.toast.copyFailed"), { id: COPY_TOAST_ID })
  }

  function toggleRegion(region: string) {
    if (!isSekaiRegion(region)) return

    if (selectedRegions.value.includes(region)) {
      selectedRegions.value = selectedRegions.value.filter((item) => item !== region)
      return
    }

    selectedRegions.value = [...selectedRegions.value, region]
  }

  function toggleDataType(dataType: string) {
    if (!isIOSUploadDataType(dataType)) return

    if (selectedDataTypes.value.includes(dataType)) {
      selectedDataTypes.value = selectedDataTypes.value.filter((item) => item !== dataType)
      return
    }

    let nextTypes = [...selectedDataTypes.value]
    if (dataType === "mysekai") {
      nextTypes = nextTypes.filter((item) => item !== "mysekai_force")
    } else if (dataType === "mysekai_force") {
      nextTypes = nextTypes.filter((item) => item !== "mysekai")
    }

    nextTypes.push(dataType)
    selectedDataTypes.value = nextTypes
  }

  function forceQxToProxyMode() {
    if (selectedSoftware.value === "qx" && selectedMode.value === "script") {
      selectedMode.value = "proxy"
      toast.info(t("tools.iosModules.toast.qxScriptFallback"))
    }
  }

  async function installModule() {
    if (!canInstall.value || !moduleUrl.value) return

    const schemeFn = IOS_URI_SCHEMES[selectedSoftware.value]
    if (!schemeFn) {
      toast.warning(t("tools.iosModules.toast.unsupportedClient"))
      return
    }

    if (typeof window === "undefined") {
      toast.error(t("tools.iosModules.toast.installUnsupported"))
      return
    }

    window.location.href = schemeFn(moduleUrl.value)
    // Off an iPhone/iPad the scheme usually opens nothing (a Mac with the
    // same app is the exception): say what to do instead of staying silent.
    if (!isApplePlatform(window.navigator.userAgent)) {
      toast.info(t("tools.iosModules.toast.installNeedsIos"))
    }
  }

  watch(chunkSize, (value) => {
    const normalized = normalizeChunkSize(value)
    if (normalized !== value) {
      chunkSize.value = normalized
    }
  })

  watch(selectedSoftware, () => {
    forceQxToProxyMode()
  })

  watch(selectedMode, () => {
    forceQxToProxyMode()
  })

  watch(
    endpointOptions,
    (options) => {
      if (options.some((option) => option.value === selectedEndpoint.value)) {
        return
      }

      const fallback = options[0]?.value ?? settingsStore.resolvedPreferredEndpoint
      if (fallback) {
        selectedEndpoint.value = fallback
      }
    },
    { immediate: true }
  )

  return {
    userStore,
    selectedSoftware,
    selectedEndpoint,
    selectedMode,
    selectedRegions,
    selectedDataTypes,
    chunkSize,
    uploadNotifications,
    supportsUploadNotifications,
    uploadNotificationsNeedReinstall,
    isGeneratingCode,
    softwareOptions,
    endpointOptions,
    modeOptions,
    regionOptions,
    dataTypeOptions,
    uploadCode,
    hasUploadCode,
    isUploadCodeUnknown,
    reloadAccount,
    isCnRestricted,
    moduleUrl,
    scriptUrl,
    canInstall,
    generateCode,
    regenerateCode,
    copyToClipboard,
    toggleRegion,
    toggleDataType,
    installModule,
  }
}
