import { computed, onMounted, ref } from "vue"
import { toast } from "vue-sonner"
import { useI18n } from "vue-i18n"
import { copyTextToClipboard, isClipboardSupported } from "@/lib/clipboard"
import { formatLocalizedDateTime } from "@/lib/date-time"
import { focusInvalidField } from "@/lib/form-focus"
import { normalizeSekaiRegion } from "@/lib/sekai-region"
import { toastErrorWithExtractedMessage } from "@/lib/toast-utils"
import { describeError, type ErrorDescription } from "@/lib/error-utils"
import { normalizeExternalHttpUrl } from "@/lib/external-url"
import { needsBearerAgain } from "@/shared/lib/admin/webhook-bearer"
import { buildWebhookUpdate, type WebhookFormValues } from "@/modules/admin-webhooks/lib/webhook-form"
import {
  createAdminWebhookEndpoint,
  deleteAdminWebhookEndpoint,
  getAdminWebhookSettings,
  getAdminWebhookSubscribers,
  listAdminWebhookEndpoints,
  updateAdminWebhookEndpoint,
  updateAdminWebhookSettings,
} from "@/modules/admin-webhooks/api/webhook"
import type {
  AdminWebhookCreatePayload,
  AdminWebhookEndpoint,
  AdminWebhookMutationResponse,
  AdminWebhookSettings,
  AdminWebhookSubscriber,
} from "@/types/admin"

type WebhookFormMode = "create" | "edit"

export type WebhookFormField = "id" | "callbackUrl" | "credential" | "bearer"
export type WebhookFormErrors = Partial<Record<WebhookFormField, string>>

export const WEBHOOK_FIELD_IDS: Record<WebhookFormField, string> = {
  id: "webhook-id",
  callbackUrl: "webhook-callback-url",
  credential: "webhook-credential",
  bearer: "webhook-bearer",
}
export const WEBHOOK_JWT_SECRET_FIELD_ID = "admin-webhooks-jwt-secret"

const DEFAULT_TOKEN_HEADER_NAME = "X-Haruki-Suite-Webhook-Token"

export function useAdminWebhookManagement() {
  const { t } = useI18n()

  const settingsLoading = ref(true)
  const settingsSaving = ref(false)
  // Load failures render inline in their card (LoadErrorState + retry); the
  // defaults below are placeholders and are never shown as server state.
  const settingsError = ref<ErrorDescription | null>(null)
  const endpointsError = ref<ErrorDescription | null>(null)
  const settings = ref<AdminWebhookSettings>({
    enabled: false,
    jwtSecretConfigured: false,
  })
  const settingsEnabled = ref(false)
  const jwtSecretInput = ref("")
  const jwtSecretError = ref("")
  const disableConfirmOpen = ref(false)

  const endpointsLoading = ref(true)
  const endpoints = ref<AdminWebhookEndpoint[]>([])
  const endpointsGeneratedAt = ref("")
  const endpointsTotal = ref(0)

  const formOpen = ref(false)
  const formMode = ref<WebhookFormMode>("create")
  const formId = ref("")
  const formCredential = ref("")
  const formCallbackUrl = ref("")
  const formBearer = ref("")
  const formEnabled = ref(true)
  const formClearBearer = ref(false)
  const formSaving = ref(false)
  const formErrors = ref<WebhookFormErrors>({})
  /** The endpoint an edit started from: only what differs from it is sent. */
  const formTarget = ref<AdminWebhookEndpoint | null>(null)

  const deleteOpen = ref(false)
  const deleting = ref(false)
  const deleteTarget = ref<AdminWebhookEndpoint | null>(null)

  const tokenDialogOpen = ref(false)
  const latestToken = ref("")
  const latestTokenHeaderName = ref(DEFAULT_TOKEN_HEADER_NAME)
  const latestTokenWebhook = ref<AdminWebhookEndpoint | null>(null)

  const subscribersOpen = ref(false)
  const subscribersLoading = ref(false)
  const subscribersLoadingMore = ref(false)
  const subscribersError = ref<ErrorDescription | null>(null)
  const subscribers = ref<AdminWebhookSubscriber[]>([])
  const subscribersTotal = ref(0)
  const subscribersNextBeforeId = ref<number | null>(null)
  const subscribersGeneratedAt = ref("")
  const subscribersWebhook = ref<AdminWebhookEndpoint | null>(null)

  /** Saving with nothing changed would only re-PUT the same values. */
  const settingsDirty = computed(() =>
    settingsEnabled.value !== settings.value.enabled || jwtSecretInput.value.trim() !== ""
  )

  function readForm(): WebhookFormValues {
    return {
      credential: formCredential.value.trim(),
      callbackUrl: formCallbackUrl.value.trim(),
      bearer: formBearer.value.trim(),
      enabled: formEnabled.value,
      clearBearer: formClearBearer.value,
    }
  }

  const formHasBearer = computed(() => formTarget.value?.hasBearer === true)
  /** The new address is another site: the stored bearer token does not go there by itself. */
  const formBearerRequired = computed(() =>
    formTarget.value !== null && needsBearerAgain(formTarget.value, readForm())
  )
  const formDirty = computed(() =>
    !formTarget.value || Object.keys(buildWebhookUpdate(formTarget.value, readForm())).length > 0
  )

  function resetForm() {
    formId.value = ""
    formCredential.value = ""
    formCallbackUrl.value = ""
    formBearer.value = ""
    formEnabled.value = true
    formClearBearer.value = false
    formErrors.value = {}
    formTarget.value = null
  }

  function clearFormError(field: WebhookFormField) {
    if (formErrors.value[field]) {
      formErrors.value = { ...formErrors.value, [field]: undefined }
    }
  }

  function applySettings(next: AdminWebhookSettings) {
    settings.value = next
    settingsEnabled.value = next.enabled
  }

  async function loadSettings() {
    settingsLoading.value = true
    settingsError.value = null
    try {
      applySettings(await getAdminWebhookSettings())
    } catch (error: unknown) {
      settingsError.value = describeError(error, t("adminWebhooks.toast.loadFailedFallback"))
    } finally {
      settingsLoading.value = false
    }
  }

  async function loadEndpoints() {
    endpointsLoading.value = true
    endpointsError.value = null
    try {
      const response = await listAdminWebhookEndpoints()
      endpoints.value = response.items
      endpointsGeneratedAt.value = response.generatedAt
      endpointsTotal.value = response.total
    } catch (error: unknown) {
      endpointsError.value = describeError(error, t("adminWebhooks.toast.loadFailedFallback"))
    } finally {
      endpointsLoading.value = false
    }
  }

  async function refreshAll() {
    await Promise.all([loadSettings(), loadEndpoints()])
  }

  function openCreateDialog() {
    resetForm()
    formMode.value = "create"
    formOpen.value = true
  }

  function openEditDialog(webhook: AdminWebhookEndpoint) {
    resetForm()
    formMode.value = "edit"
    formTarget.value = webhook
    formId.value = webhook.id
    // The credential and the bearer token stay blank: blank keeps the stored one.
    formCallbackUrl.value = webhook.callbackUrl
    formEnabled.value = webhook.enabled
    formOpen.value = true
  }

  /** Inline field messages; the first invalid field is scrolled to and focused. */
  function validateWebhookForm(): boolean {
    const errors: WebhookFormErrors = {}
    const callbackUrl = formCallbackUrl.value.trim()
    if (!callbackUrl) {
      errors.callbackUrl = t("adminWebhooks.toast.validation.callbackRequired")
    } else if (!normalizeExternalHttpUrl(callbackUrl)) {
      errors.callbackUrl = t("adminWebhooks.toast.validation.callbackInvalid")
    }

    const id = formId.value.trim()
    if (formMode.value === "create" && id.includes("/")) {
      errors.id = t("adminWebhooks.toast.validation.idInvalid")
    }

    const credential = formCredential.value.trim()
    if (credential.includes("/")) {
      errors.credential = t("adminWebhooks.toast.validation.credentialInvalid")
    }

    if (formBearerRequired.value) {
      errors.bearer = t("backendMessages.webhookBearerRequired")
    }

    formErrors.value = errors
    const firstInvalid = (["id", "callbackUrl", "credential", "bearer"] as const).find((field) => errors[field])
    if (firstInvalid) {
      focusInvalidField(WEBHOOK_FIELD_IDS[firstInvalid])
      return false
    }
    return true
  }

  function validateSettingsForm(): boolean {
    const jwtSecret = jwtSecretInput.value.trim()
    if (jwtSecretInput.value !== "" && jwtSecret === "") {
      jwtSecretError.value = t("adminWebhooks.toast.validation.jwtSecretInvalid")
      focusInvalidField(WEBHOOK_JWT_SECRET_FIELD_ID)
      return false
    }
    jwtSecretError.value = ""
    return true
  }

  function updateJwtSecretInput(value: string) {
    jwtSecretInput.value = value
    jwtSecretError.value = ""
  }

  /** `expected`: a new endpoint or a new credential comes with a new token, if the JWT secret is set. */
  function showReturnedToken(result: AdminWebhookMutationResponse, expected: boolean) {
    if (!result.token) {
      if (expected && !settings.value.jwtSecretConfigured) {
        toast.info(t("adminWebhooks.toast.savedWithoutToken"))
      }
      return
    }

    latestToken.value = result.token
    latestTokenHeaderName.value = result.tokenHeaderName || DEFAULT_TOKEN_HEADER_NAME
    latestTokenWebhook.value = result.webhook
    tokenDialogOpen.value = true
  }

  async function saveWebhook() {
    if (formSaving.value) {
      return
    }
    if (!validateWebhookForm()) {
      return
    }
    if (!formDirty.value) {
      return
    }

    formSaving.value = true
    try {
      let result: AdminWebhookMutationResponse
      let tokenExpected = true
      const target = formTarget.value
      if (!target) {
        const payload: AdminWebhookCreatePayload = {
          id: formId.value.trim() || undefined,
          credential: formCredential.value.trim() || undefined,
          callbackUrl: formCallbackUrl.value.trim(),
          bearer: formBearer.value.trim() || undefined,
          enabled: formEnabled.value,
        }
        result = await createAdminWebhookEndpoint(payload)
        toast.success(t("adminWebhooks.toast.created"))
      } else {
        const payload = buildWebhookUpdate(target, readForm())
        tokenExpected = payload.credential !== undefined
        result = await updateAdminWebhookEndpoint(target.id, payload)
        toast.success(t("adminWebhooks.toast.saved"))
      }

      formOpen.value = false
      resetForm()
      await loadEndpoints()
      showReturnedToken(result, tokenExpected)
    } catch (error: unknown) {
      toastErrorWithExtractedMessage(
        formMode.value === "create"
          ? t("adminWebhooks.toast.createFailedTitle")
          : t("adminWebhooks.toast.saveFailedTitle"),
        error,
        t("adminWebhooks.toast.loadFailedFallback")
      )
    } finally {
      formSaving.value = false
    }
  }

  function confirmDelete(webhook: AdminWebhookEndpoint) {
    deleteTarget.value = webhook
    deleteOpen.value = true
  }

  /**
   * Runs from the delete ConfirmDialog, which closes itself on success and
   * shows a failure inline, so this lets the error propagate instead of toasting.
   */
  async function executeDelete() {
    if (deleting.value || !deleteTarget.value) {
      return
    }

    deleting.value = true
    try {
      await deleteAdminWebhookEndpoint(deleteTarget.value.id)
      toast.success(t("adminWebhooks.toast.deleted"))
      await loadEndpoints()
    } finally {
      deleting.value = false
    }
  }

  /** The PUT itself; rethrows so the disable ConfirmDialog can report inline. */
  async function executeSaveSettings() {
    if (settingsSaving.value) {
      return
    }

    settingsSaving.value = true
    try {
      const payload: { enabled?: boolean; jwtSecret?: string } = {
        enabled: settingsEnabled.value,
      }
      if (jwtSecretInput.value.trim()) {
        payload.jwtSecret = jwtSecretInput.value.trim()
      }

      await updateAdminWebhookSettings(payload)
      toast.success(t("adminWebhooks.toast.settingsSaved"))
      jwtSecretInput.value = ""
      await loadSettings()
    } finally {
      settingsSaving.value = false
    }
  }

  /** Switching global delivery off is confirmed first; everything else saves directly. */
  async function saveSettings() {
    if (settingsSaving.value || !settingsDirty.value) {
      return
    }
    if (!validateSettingsForm()) {
      return
    }
    if (settings.value.enabled && !settingsEnabled.value) {
      disableConfirmOpen.value = true
      return
    }
    try {
      await executeSaveSettings()
    } catch (error: unknown) {
      toastErrorWithExtractedMessage(
        t("adminWebhooks.toast.saveSettingsFailedTitle"),
        error,
        t("adminWebhooks.toast.loadFailedFallback")
      )
    }
  }

  // Closing the dialog and opening another endpoint must not mix their answers.
  let subscribersRequestId = 0

  async function loadSubscribers() {
    const webhookId = subscribersWebhook.value?.id
    if (!webhookId) return
    const requestId = ++subscribersRequestId
    subscribersLoading.value = true
    subscribersLoadingMore.value = false
    subscribersError.value = null
    subscribers.value = []
    subscribersTotal.value = 0
    subscribersNextBeforeId.value = null
    subscribersGeneratedAt.value = ""

    try {
      const response = await getAdminWebhookSubscribers(webhookId)
      if (requestId !== subscribersRequestId) return
      subscribers.value = response.items
      subscribersTotal.value = response.total
      subscribersNextBeforeId.value = response.nextBeforeId
      subscribersGeneratedAt.value = response.generatedAt
    } catch (error: unknown) {
      if (requestId !== subscribersRequestId) return
      subscribersError.value = describeError(error, t("adminWebhooks.toast.loadFailedFallback"))
    } finally {
      if (requestId === subscribersRequestId) subscribersLoading.value = false
    }
  }

  function openSubscribers(webhook: AdminWebhookEndpoint) {
    subscribersWebhook.value = webhook
    subscribersOpen.value = true
    void loadSubscribers()
  }

  async function loadMoreSubscribers() {
    const webhookId = subscribersWebhook.value?.id
    const beforeId = subscribersNextBeforeId.value
    if (!webhookId || beforeId === null || subscribersLoadingMore.value) return
    const requestId = subscribersRequestId
    subscribersLoadingMore.value = true
    try {
      const response = await getAdminWebhookSubscribers(webhookId, beforeId)
      if (requestId !== subscribersRequestId) return
      subscribers.value = [...subscribers.value, ...response.items]
      subscribersTotal.value = response.total
      subscribersNextBeforeId.value = response.nextBeforeId
    } catch (error: unknown) {
      if (requestId !== subscribersRequestId) return
      toastErrorWithExtractedMessage(
        t("adminWebhooks.toast.loadSubscribersFailedTitle"),
        error,
        t("adminWebhooks.toast.loadFailedFallback")
      )
    } finally {
      if (requestId === subscribersRequestId) subscribersLoadingMore.value = false
    }
  }

  async function copyLatestToken() {
    if (!latestToken.value) {
      toast.error(t("adminWebhooks.toast.copyFailedTitle"), {
        description: t("adminWebhooks.toast.copyFailedEmpty"),
      })
      return
    }

    if (!isClipboardSupported()) {
      toast.error(t("adminWebhooks.toast.copyFailedTitle"), {
        description: t("adminWebhooks.toast.copyFailedClipboardUnsupported"),
      })
      return
    }

    const copied = await copyTextToClipboard(latestToken.value)
    if (!copied) {
      toast.error(t("adminWebhooks.toast.copyFailedTitle"), {
        description: t("adminWebhooks.toast.copyFailedClipboardUnsupported"),
      })
      return
    }

    toast.success(t("adminWebhooks.toast.copied"))
  }

  function formatDate(value?: string) {
    return formatLocalizedDateTime(value, "dateTime", t("adminWebhooks.common.fallback"))
  }

  function serverLabel(value: string) {
    const region = normalizeSekaiRegion(value.trim())
    return region ? t(`userSettings.gameBinding.region.${region}`) : value || t("adminWebhooks.common.fallback")
  }

  function dataTypeLabel(value: string) {
    const normalized = value.trim().toLowerCase()
    if (normalized === "suite" || normalized === "mysekai") {
      return t(`adminStatistics.uploadLogs.dataType.${normalized}`)
    }
    return value || t("adminWebhooks.common.fallback")
  }

  onMounted(() => {
    void refreshAll()
  })

  return {
    settingsLoading,
    settingsSaving,
    settingsError,
    settings,
    settingsEnabled,
    settingsDirty,
    jwtSecretInput,
    jwtSecretError,
    disableConfirmOpen,
    endpointsLoading,
    endpointsError,
    loadSettings,
    loadEndpoints,
    endpoints,
    endpointsGeneratedAt,
    endpointsTotal,
    formOpen,
    formMode,
    formId,
    formCredential,
    formCallbackUrl,
    formBearer,
    formEnabled,
    formClearBearer,
    formSaving,
    formErrors,
    formDirty,
    formHasBearer,
    formBearerRequired,
    deleteOpen,
    deleting,
    deleteTarget,
    tokenDialogOpen,
    latestToken,
    latestTokenHeaderName,
    latestTokenWebhook,
    subscribersOpen,
    subscribersLoading,
    subscribersLoadingMore,
    subscribersError,
    subscribers,
    subscribersTotal,
    subscribersNextBeforeId,
    subscribersGeneratedAt,
    subscribersWebhook,
    refreshAll,
    openCreateDialog,
    openEditDialog,
    clearFormError,
    saveWebhook,
    confirmDelete,
    executeDelete,
    saveSettings,
    executeSaveSettings,
    updateJwtSecretInput,
    openSubscribers,
    loadSubscribers,
    loadMoreSubscribers,
    copyLatestToken,
    formatDate,
    serverLabel,
    dataTypeLabel,
  }
}
