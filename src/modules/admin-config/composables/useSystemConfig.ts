import { computed, onMounted, ref, watch } from "vue"
import { toast } from "vue-sonner"
import { useI18n } from "vue-i18n"
import { getPublicApiKeys, updatePublicApiKeys } from "@/modules/admin-config/api/public-api-keys"
import { getRuntimeConfig, updateRuntimeConfig } from "@/modules/admin-config/api/runtime"
import {
  RUNTIME_SWITCH_KEYS,
  buildRuntimeSwitchPayload,
  readRuntimeSwitch,
  type RuntimeSwitchName,
} from "@/modules/admin-config/lib/runtime-switch"
import {
  EMPTY_ALLOWED_KEYS_DRAFT,
  addAllowedKeys,
  applyAllowedKeysDraft,
  isAllowedKeysDraftDirty,
  removeAllowedKey,
  restoreAllowedKey,
  splitKeyInput,
  type AllowedKeysDraft,
} from "@/modules/admin-config/lib/allowed-keys"
import { findJsonError, type JsonDocumentError } from "@/modules/admin-config/lib/json-text"
import { formatRuntimeEditorJson } from "@/modules/admin-config/lib/runtime-editor"
import { isJsonRecord } from "@/lib/json-utils"
import type { RuntimeConfig } from "@/types/admin"
import { describeError, type ErrorDescription } from "@/lib/error-utils"
import { toastErrorWithExtractedMessage } from "@/lib/toast-utils"

export function useSystemConfig() {
  const { t } = useI18n()
  const apiKeysLoading = ref(true)
  // Load failures render inline (LoadErrorState) instead of toasting.
  const apiKeysLoadError = ref<ErrorDescription | null>(null)
  // The allowlist as loaded, and the edits on top of it: keys struck out and
  // keys added. Nothing is sent until the admin saves.
  const apiKeys = ref<string[]>([])
  const apiKeysDraft = ref<AllowedKeysDraft>(EMPTY_ALLOWED_KEYS_DRAFT)
  const apiKeyInput = ref("")
  // Shown under the add field; cleared on the next edit.
  const apiKeyInputError = ref<string | null>(null)
  const apiKeysSaving = ref(false)

  const runtimeLoading = ref(true)
  // A reload that keeps the loaded configuration on screen (after a switch or
  // an allowlist save) instead of falling back to the skeleton.
  const runtimeRefreshing = ref(false)
  const runtimeLoadError = ref<ErrorDescription | null>(null)
  const runtimeConfig = ref<RuntimeConfig>({})
  const runtimeJson = ref("")
  const runtimeSaving = ref(false)
  const runtimeValidationError = ref<JsonDocumentError | null>(null)
  const runtimeSaveDialogOpen = ref(false)
  // The parsed config the confirm dialog applies; set when the dialog opens.
  let pendingRuntimeConfig: RuntimeConfig | null = null

  // Nothing is dirty without a loaded baseline: while loading or after a
  // failed load the editor holds no server state to differ from.
  const apiKeysDirty = computed(() =>
    !apiKeysLoading.value && !apiKeysLoadError.value && isAllowedKeysDraftDirty(apiKeysDraft.value)
  )
  const runtimeDirty = computed(() =>
    !runtimeLoading.value && !runtimeLoadError.value && runtimeJson.value !== formatRuntimeEditorJson(runtimeConfig.value)
  )

  const switchDialogOpen = ref(false)
  // What the confirm dialog applies; kept after closing so its text does not flip mid-animation.
  const switchTarget = ref<{ name: RuntimeSwitchName; enabled: boolean }>({ name: "oauth2DeviceFlow", enabled: false })
  const switchSaving = ref(false)

  function isSwitchOn(name: RuntimeSwitchName): boolean {
    return readRuntimeSwitch(runtimeConfig.value, RUNTIME_SWITCH_KEYS[name])
  }

  watch(runtimeJson, () => {
    runtimeValidationError.value = null
  })

  async function loadApiKeys() {
    apiKeysLoading.value = true
    apiKeysLoadError.value = null
    try {
      apiKeys.value = await getPublicApiKeys()
      apiKeysDraft.value = EMPTY_ALLOWED_KEYS_DRAFT
    } catch (error: unknown) {
      apiKeysLoadError.value = describeError(error, t("adminConfig.allowedKeys.loadFailed"))
    } finally {
      apiKeysLoading.value = false
    }
  }

  async function loadRuntimeConfig(options: { silent?: boolean } = {}) {
    const busy = options.silent ? runtimeRefreshing : runtimeLoading
    busy.value = true
    if (!options.silent) {
      runtimeLoadError.value = null
    }
    try {
      const data = await getRuntimeConfig()
      runtimeConfig.value = data
      // Without the allowlist, which the list above edits (see runtime-editor.ts).
      runtimeJson.value = formatRuntimeEditorJson(data)
      runtimeLoadError.value = null
    } catch (error: unknown) {
      runtimeLoadError.value = describeError(error, t("adminConfig.toast.loadRuntimeFailedTitle"))
    } finally {
      busy.value = false
    }
  }

  /** The document in the editor; null after setting the inline message for one that does not parse. */
  function readRuntimeEditor(): RuntimeConfig | null {
    const position = findJsonError(runtimeJson.value)
    if (position) {
      runtimeValidationError.value = {
        message: t("adminConfig.runtime.invalidJson", { line: position.line, column: position.column }),
        offset: position.offset,
      }
      return null
    }
    const parsed: unknown = JSON.parse(runtimeJson.value)
    if (!isJsonRecord(parsed)) {
      runtimeValidationError.value = { message: t("adminConfig.runtime.invalidSchema"), offset: 0 }
      return null
    }
    return parsed
  }

  /** Indents the document in the editor; one that does not parse stays as typed and is reported. */
  function formatRuntimeConfig() {
    const parsed = readRuntimeEditor()
    if (parsed) runtimeJson.value = JSON.stringify(parsed, null, 2)
  }

  /** Typing in the add field; a corrected entry drops its message right away. */
  function setApiKeyInput(value: string) {
    apiKeyInput.value = value
    apiKeyInputError.value = null
  }

  /** Adds the keys typed or pasted into the add field (several at once, separated by commas or spaces). */
  function addApiKeys() {
    if (apiKeysSaving.value) return
    const incoming = splitKeyInput(apiKeyInput.value)
    if (incoming.length === 0) {
      apiKeyInputError.value = t("adminConfig.allowedKeys.validation.empty")
      return
    }
    const result = addAllowedKeys(apiKeys.value, apiKeysDraft.value, incoming)
    apiKeysDraft.value = result.draft
    // Keys that went in leave the field; the ones already listed stay to be corrected.
    apiKeyInput.value = result.duplicates.join(", ")
    apiKeyInputError.value = result.duplicates.length > 0
      ? t("adminConfig.allowedKeys.validation.duplicate", { keys: result.duplicates.join(", ") })
      : null
  }

  function removeApiKey(key: string) {
    if (apiKeysSaving.value) return
    apiKeysDraft.value = removeAllowedKey(apiKeys.value, apiKeysDraft.value, key)
  }

  function restoreApiKey(key: string) {
    if (apiKeysSaving.value) return
    apiKeysDraft.value = restoreAllowedKey(apiKeysDraft.value, key)
  }

  function resetApiKeys() {
    if (apiKeysSaving.value) return
    apiKeysDraft.value = EMPTY_ALLOWED_KEYS_DRAFT
    setApiKeyInput("")
  }

  async function saveApiKeys() {
    if (apiKeysSaving.value || !apiKeysDirty.value) return

    apiKeysSaving.value = true
    try {
      // The backend answers with the list it stored (trimmed, without duplicates).
      apiKeys.value = await updatePublicApiKeys(applyAllowedKeysDraft(apiKeys.value, apiKeysDraft.value))
      apiKeysDraft.value = EMPTY_ALLOWED_KEYS_DRAFT
      setApiKeyInput("")
      // The runtime configuration carries the same list; refresh it unless
      // that would drop unsaved edits in the JSON editor.
      if (!runtimeDirty.value && !runtimeLoading.value && !runtimeLoadError.value) {
        void loadRuntimeConfig({ silent: true })
      }
      toast.success(t("adminConfig.allowedKeys.saved"))
    } catch (error: unknown) {
      toastErrorWithExtractedMessage(
        t("adminConfig.toast.saveFailedTitle"),
        error,
        t("adminConfig.toast.saveFailedFallback")
      )
    } finally {
      apiKeysSaving.value = false
    }
  }

  /** Validates the runtime JSON; a valid document opens the apply confirmation. */
  function requestSaveRuntimeConfig() {
    if (runtimeSaving.value) return
    pendingRuntimeConfig = readRuntimeEditor()
    if (pendingRuntimeConfig) runtimeSaveDialogOpen.value = true
  }

  function setRuntimeSaveDialogOpen(open: boolean) {
    runtimeSaveDialogOpen.value = open
  }

  /** Runs inside the confirm dialog: rejects on failure so the dialog shows it inline. */
  async function confirmSaveRuntimeConfig() {
    const parsed = pendingRuntimeConfig
    if (!parsed) return
    runtimeSaving.value = true
    try {
      await updateRuntimeConfig(parsed)
    } finally {
      runtimeSaving.value = false
    }
    pendingRuntimeConfig = null
    await loadRuntimeConfig({ silent: true })
    // The editor does not show the allowlist, but one typed into it is sent
    // and stored; show what the backend holds now, unless the list has
    // unsaved edits of its own.
    if (!apiKeysDirty.value && !apiKeysLoading.value && !apiKeysLoadError.value) {
      void loadApiKeys()
    }
    toast.success(t("adminConfig.toast.runtimeUpdated"))
  }

  function requestSwitchChange(name: RuntimeSwitchName, enabled: boolean) {
    // Reloading after the switch would overwrite unsaved edits in the editor.
    if (runtimeLoading.value || runtimeLoadError.value || runtimeDirty.value || switchSaving.value) return
    switchTarget.value = { name, enabled }
    switchDialogOpen.value = true
  }

  function setSwitchDialogOpen(open: boolean) {
    switchDialogOpen.value = open
  }

  /**
   * Applies the confirmed switch with the runtime PUT the editor uses, so it
   * passes the same backend checks. Runs inside the confirm dialog: a failed
   * PUT rejects and is shown there; the reload afterwards reports inline.
   */
  async function confirmSwitchChange() {
    const { name, enabled } = switchTarget.value
    if (switchSaving.value) return

    switchSaving.value = true
    try {
      await updateRuntimeConfig(buildRuntimeSwitchPayload(RUNTIME_SWITCH_KEYS[name], enabled))
    } finally {
      switchSaving.value = false
    }
    await loadRuntimeConfig({ silent: true })
    if (runtimeLoadError.value) return
    // A backend that does not know the switch accepts the PUT and ignores it.
    if (isSwitchOn(name) !== enabled) {
      toast.warning(t("adminConfig.toast.switchNotApplied"))
      return
    }
    toast.success(t(`adminConfig.runtimeSwitches.${name}.${enabled ? "enabled" : "disabled"}`))
  }

  onMounted(() => {
    void loadApiKeys()
    void loadRuntimeConfig()
  })

  return {
    apiKeysLoading,
    apiKeysLoadError,
    apiKeys,
    apiKeysDraft,
    apiKeyInput,
    apiKeyInputError,
    apiKeysSaving,
    apiKeysDirty,
    runtimeLoading,
    runtimeRefreshing,
    runtimeConfig,
    runtimeLoadError,
    runtimeJson,
    runtimeSaving,
    runtimeDirty,
    runtimeValidationError,
    runtimeSaveDialogOpen,
    switchDialogOpen,
    switchTarget,
    switchSaving,
    loadApiKeys,
    loadRuntimeConfig,
    setApiKeyInput,
    addApiKeys,
    removeApiKey,
    restoreApiKey,
    resetApiKeys,
    saveApiKeys,
    formatRuntimeConfig,
    requestSaveRuntimeConfig,
    setRuntimeSaveDialogOpen,
    confirmSaveRuntimeConfig,
    isSwitchOn,
    requestSwitchChange,
    setSwitchDialogOpen,
    confirmSwitchChange,
  }
}
