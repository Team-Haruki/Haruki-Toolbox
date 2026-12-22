import { computed, nextTick, ref, watch } from "vue"
import { toast } from "vue-sonner"
import { useI18n } from "vue-i18n"
import { useRouter } from "vue-router"
import { useUserStore } from "@/shared/stores/user"
import { unwrapUpdatedData } from "@/core/http/call-api"
import { syncAccount } from "@/core/session/bootstrap"
import { checkLiveSession } from "@/core/session/live-session"
import type { GameBindingSwitches } from "@/types/game-account"
import type { GameAccountBinding, SekaiRegion } from "@/types/store"
import { copyTextToClipboard, isClipboardSupported } from "@/lib/clipboard"
import { extractErrorMessage, readApiErrorStatus } from "@/lib/error-utils"
import { normalizeMysekaiPermissions, normalizeSuitePermissions } from "@/lib/game-binding-permissions"
import { SEKAI_REGIONS } from "@/lib/sekai-region"
import { resolveRequiredUserId } from "@/modules/user-settings/lib/current-user"
import {
  addGameAccount,
  generateGameAccountVerificationCode,
  isBindingConflict,
  removeGameAccount,
  updateGameAccount,
} from "@/modules/user-settings/api/game-account"

/** DOM id of the UID field in the edit dialog; validation focuses it. */
export const BINDING_UID_INPUT_ID = "binding-user-id"

/** A binding as the edit dialog shows it, before anything in it is moved. */
interface BindingSnapshot {
  server: SekaiRegion
  userId: string
  switches: GameBindingSwitches
}

/** The switches as this page shows them; a stored switch the page does not know is not among them. */
function switchesOf(account?: GameAccountBinding | null): GameBindingSwitches {
  return {
    suite: normalizeSuitePermissions(account?.suite),
    mysekai: normalizeMysekaiPermissions(account?.mysekai),
  }
}

function sameSwitches(left: GameBindingSwitches, right: GameBindingSwitches): boolean {
  return JSON.stringify(left) === JSON.stringify(right)
}

function toEditableAccount(account?: GameAccountBinding | null): GameAccountBinding {
  return {
    server: account?.server ?? "jp",
    userId: account?.userId ?? "",
    verified: account?.verified ?? false,
    ...switchesOf(account),
  }
}

export function useGameAccountBindingManagement() {
  const { t } = useI18n()
  const router = useRouter()
  const userStore = useUserStore()
  const allowCNMysekai = computed(() => userStore.allowCNMysekai === true)
  const regionLabels = computed<Record<SekaiRegion, string>>(() => ({
    jp: t("userSettings.gameBinding.region.jp"),
    en: t("userSettings.gameBinding.region.en"),
    tw: t("userSettings.gameBinding.region.tw"),
    kr: t("userSettings.gameBinding.region.kr"),
    cn: t("userSettings.gameBinding.region.cn"),
  }))
  const regionOptions = computed<ReadonlyArray<{ value: SekaiRegion; label: string }>>(() =>
    SEKAI_REGIONS.map((value) => ({
      value,
      label: regionLabels.value[value],
    }))
  )

  const isCreating = ref(false)
  const generatedCode = ref("")
  const showEditDialog = ref(false)
  const showVerifyDialog = ref(false)
  const showDeleteDialog = ref(false)
  const suppressNextEditClose = ref(false)
  let suppressEditCloseTimer: ReturnType<typeof setTimeout> | null = null
  const userIdInput = ref("")
  /** Inline error under the UID field; empty when the field is valid. */
  const userIdError = ref("")
  const verificationTriggered = ref(false)
  /**
   * The UID or server changed after a verification code was generated, so the
   * earlier verification no longer applies and Save is disabled again.
   */
  const verificationInvalidated = ref(false)
  const editTarget = ref<GameAccountBinding | null>(null)
  const deleteTarget = ref<GameAccountBinding | null>(null)
  const isSaving = ref(false)
  const isDeleting = ref(false)
  const isVerifying = ref(false)
  const settingDefaultKey = ref<string | null>(null)
  const editSnapshot = ref<BindingSnapshot | null>(null)
  const verifiedBindingSnapshot = ref<{ server: SekaiRegion; userId: string } | null>(null)

  const data = computed<GameAccountBinding[]>(() =>
    Array.isArray(userStore.gameAccountBindings) ? userStore.gameAccountBindings : []
  )

  function findBinding(target: { server: SekaiRegion; userId: string }) {
    return data.value.find((item) => item.server === target.server && String(item.userId) === String(target.userId))
  }

  /**
   * Reads the account again. An update carries whole switches and the live
   * backend stores them whatever `expected` says, so each one starts from the
   * stored switches: a page left open must not turn one back on.
   */
  async function reloadAccount(): Promise<boolean> {
    try {
      return await syncAccount()
    } catch (error: unknown) {
      if (readApiErrorStatus(error) === 401) {
        await checkLiveSession(router, "request-refused")
      }
      throw error
    }
  }

  function requireCurrentUserId(errorTitle: string) {
    return resolveRequiredUserId(userStore.userId, errorTitle)
  }

  function clearVerificationState() {
    verificationTriggered.value = false
    generatedCode.value = ""
    verifiedBindingSnapshot.value = null
  }

  function suppressTransientEditClose() {
    suppressNextEditClose.value = true
    if (suppressEditCloseTimer) {
      clearTimeout(suppressEditCloseTimer)
    }
    suppressEditCloseTimer = setTimeout(() => {
      suppressNextEditClose.value = false
      suppressEditCloseTimer = null
    }, 250)
  }

  function setEditDialogOpen(open: boolean) {
    if (open) {
      showEditDialog.value = true
      suppressNextEditClose.value = false
      return
    }

    if (showVerifyDialog.value || suppressNextEditClose.value) {
      suppressTransientEditClose()
      return
    }

    showEditDialog.value = false
  }

  function setVerifyDialogOpen(open: boolean) {
    if (open) {
      showVerifyDialog.value = true
      return
    }

    if (showVerifyDialog.value) {
      suppressTransientEditClose()
    }
    showVerifyDialog.value = false
  }

  function startAdd() {
    isCreating.value = true
    clearVerificationState()
    verificationInvalidated.value = false
    userIdError.value = ""
    suppressNextEditClose.value = false
    editSnapshot.value = null
    editTarget.value = toEditableAccount()
    userIdInput.value = ""
    showEditDialog.value = true
  }

  function startEdit(account: GameAccountBinding) {
    isCreating.value = false
    clearVerificationState()
    verificationInvalidated.value = false
    userIdError.value = ""
    suppressNextEditClose.value = false
    showBinding(account)
    userIdInput.value = String(account.userId)
    showEditDialog.value = true
    void refreshOpenedBinding()
  }

  function showBinding(account: GameAccountBinding) {
    editSnapshot.value = {
      server: account.server,
      userId: String(account.userId),
      switches: switchesOf(account),
    }
    editTarget.value = toEditableAccount(account)
  }

  /** The list may be hours old: the dialog follows what is stored now, unless a switch was moved already. */
  async function refreshOpenedBinding() {
    const opened = editSnapshot.value
    const reloaded = await reloadAccount().catch(() => false)
    if (!reloaded || !opened || isSaving.value || !isShowing(opened)) return

    const stored = findBinding(opened)
    if (stored && sameSwitches(switchesOf(editTarget.value), opened.switches)) {
      showBinding(stored)
    }
  }

  function isShowing(snapshot: BindingSnapshot): boolean {
    return showEditDialog.value && editSnapshot.value === snapshot
  }

  /** The switches changed elsewhere, so nothing was saved: shows the stored ones, or closes when they are not known. */
  function reportChangedSwitches(snapshot: BindingSnapshot, stored: GameAccountBinding | undefined) {
    if (isShowing(snapshot)) {
      if (stored) {
        showBinding(stored)
      } else {
        showEditDialog.value = false
      }
    }
    toast.error(t("userSettings.gameBinding.toast.saveFailedTitle"), {
      description: t("backendMessages.bindingSettingsChanged"),
    })
  }

  function confirmDelete(account: GameAccountBinding) {
    deleteTarget.value = account
    showDeleteDialog.value = true
  }

  /**
   * Removes the binding the delete dialog is showing. Rejects on failure so
   * the confirm dialog stays open with the reason; never toasts the failure.
   */
  async function handleDelete() {
    if (!deleteTarget.value || isDeleting.value) return

    const currentUserId = requireCurrentUserId(t("userSettings.gameBinding.toast.deleteFailedTitle"))
    if (!currentUserId) return

    isDeleting.value = true
    try {
      const resp = await removeGameAccount(
        deleteTarget.value.server,
        String(deleteTarget.value.userId),
        currentUserId,
        { skipErrorToast: true }
      )
      const updatedData = unwrapUpdatedData(resp, t("userSettings.gameBinding.title"))
      const updated = updatedData.gameAccountBindings
      userStore.setUser({ gameAccountBindings: updated })
      toast.success(t("userSettings.gameBinding.toast.deleteSuccessTitle"))
      deleteTarget.value = null
    } finally {
      isDeleting.value = false
    }
  }

  function focusUidField() {
    void nextTick(() => {
      document.getElementById(BINDING_UID_INPUT_ID)?.focus()
    })
  }

  /** Validates the UID field inline; returns the trimmed UID or null. */
  function validateUid(): string | null {
    const uid = userIdInput.value.trim()
    if (!uid) {
      userIdError.value = t("userSettings.gameBinding.validation.uidRequired")
      focusUidField()
      return null
    }
    if (!/^\d+$/.test(uid)) {
      userIdError.value = t("userSettings.gameBinding.toast.uidMustBeNumericDescription")
      focusUidField()
      return null
    }
    userIdError.value = ""
    return uid
  }

  function clearUidError() {
    userIdError.value = ""
  }

  async function handleEditSave() {
    if (!editTarget.value || isSaving.value) return

    if (isCreating.value && !verificationTriggered.value) {
      toast.error(t("userSettings.gameBinding.toast.saveFailedTitle"), {
        description: verificationInvalidated.value
          ? t("userSettings.gameBinding.validation.uidChangedReverify")
          : t("userSettings.gameBinding.toast.verifyBeforeCreateDescription"),
      })
      return
    }

    const currentUserId = requireCurrentUserId(t("userSettings.gameBinding.toast.saveFailedTitle"))
    if (!currentUserId) return

    const currentGameUid = validateUid()
    if (!currentGameUid) return

    const snapshot = editSnapshot.value
    isSaving.value = true
    try {
      const switches = switchesOf(editTarget.value)
      if (editTarget.value.server === "cn" && userStore.allowCNMysekai !== true) {
        switches.mysekai = normalizeMysekaiPermissions(null)
      }

      if (snapshot) {
        // Cancelled meanwhile, or signed out: nothing is sent.
        if (!await reloadAccount() || !isShowing(snapshot)) return
        const stored = findBinding(snapshot)
        if (!stored || !sameSwitches(switchesOf(stored), snapshot.switches)) {
          reportChangedSwitches(snapshot, stored)
          return
        }
      }

      const requestOptions = { skipErrorToast: true }
      const resp = snapshot
        ? await updateGameAccount(snapshot.server, snapshot.userId, currentUserId, { ...switches, expected: snapshot.switches }, requestOptions)
        : await addGameAccount(editTarget.value.server, currentGameUid, currentUserId, switches, requestOptions)

      const updatedData = unwrapUpdatedData(resp, t("userSettings.gameBinding.title"))
      const updated = updatedData.gameAccountBindings
      userStore.setUser({ gameAccountBindings: updated })

      toast.success(t("userSettings.gameBinding.toast.saveSuccessTitle"))
      showEditDialog.value = false
    } catch (error: unknown) {
      if (snapshot && isBindingConflict(error)) {
        const reloaded = await reloadAccount().catch(() => false)
        reportChangedSwitches(snapshot, reloaded ? findBinding(snapshot) : undefined)
        return
      }
      toast.error(t("userSettings.gameBinding.toast.saveFailedTitle"), {
        description: extractErrorMessage(error, t("userSettings.gameBinding.toast.saveFailedFallback")),
      })
    } finally {
      isSaving.value = false
    }
  }

  async function setDefaultBinding(account: GameAccountBinding) {
    if (settingDefaultKey.value) return
    const currentUserId = requireCurrentUserId(t("userSettings.gameBinding.toast.setDefaultFailedTitle"))
    if (!currentUserId) return

    settingDefaultKey.value = `${account.server}:${account.userId}`
    try {
      if (!await reloadAccount()) return
      const switches = switchesOf(findBinding(account) ?? account)
      const resp = await updateGameAccount(account.server, String(account.userId), currentUserId, {
        ...switches,
        expected: switches,
        isDefault: true,
      }, { skipErrorToast: true })

      const updatedData = unwrapUpdatedData(resp, t("userSettings.gameBinding.title"))
      userStore.setUser({ gameAccountBindings: updatedData.gameAccountBindings })
      toast.success(t("userSettings.gameBinding.toast.setDefaultSuccessTitle"))
    } catch (error: unknown) {
      if (isBindingConflict(error)) await reloadAccount().catch(() => false)
      toast.error(t("userSettings.gameBinding.toast.setDefaultFailedTitle"), {
        description: extractErrorMessage(error, t("userSettings.gameBinding.toast.setDefaultFailedFallback")),
      })
    } finally {
      settingDefaultKey.value = null
    }
  }

  async function handleVerify() {
    if (isVerifying.value) return
    const uidStr = validateUid()
    if (!uidStr) return

    if (!editTarget.value?.server) {
      toast.error(t("userSettings.gameBinding.toast.generateCodeFailedTitle"), {
        description: t("userSettings.gameBinding.toast.selectServerAndUidDescription"),
      })
      return
    }

    const currentUserId = requireCurrentUserId(t("userSettings.gameBinding.toast.generateCodeFailedTitle"))
    if (!currentUserId) return

    isVerifying.value = true
    try {
      const resp = await generateGameAccountVerificationCode(editTarget.value.server, uidStr, currentUserId, {
        skipErrorToast: true,
      })
      generatedCode.value = resp.updatedData?.oneTimePassword ?? resp.oneTimePassword ?? ""
      if (!generatedCode.value) {
        toast.error(t("userSettings.gameBinding.toast.generateCodeFailedTitle"), {
          description: t("userSettings.gameBinding.toast.missingCodeDescription"),
        })
        return
      }

      showVerifyDialog.value = true
      verifiedBindingSnapshot.value = {
        server: editTarget.value.server,
        userId: uidStr,
      }
      verificationTriggered.value = true
      verificationInvalidated.value = false
    } catch (error: unknown) {
      toast.error(t("userSettings.gameBinding.toast.generateCodeFailedTitle"), {
        description: extractErrorMessage(error, t("userSettings.gameBinding.toast.generateCodeFailedFallback")),
      })
    } finally {
      isVerifying.value = false
    }
  }

  async function copyCodeToClipboard() {
    if (!generatedCode.value) return

    if (!isClipboardSupported()) {
      toast.error(t("userSettings.gameBinding.toast.copyFailedTitle"), {
        description: t("userSettings.gameBinding.toast.clipboardUnsupportedDescription"),
      })
      return
    }

    if (await copyTextToClipboard(generatedCode.value)) {
      toast.success(t("userSettings.gameBinding.toast.copySuccessTitle"))
      return
    }

    toast.error(t("userSettings.gameBinding.toast.copyFailedTitle"), {
      description: t("userSettings.gameBinding.toast.copyFallbackDescription"),
    })
  }

  watch(
    [isCreating, () => editTarget.value?.server, userIdInput],
    ([creating, server, currentUserId]) => {
      if (!creating || !verifiedBindingSnapshot.value || !server) {
        return
      }

      const snapshot = verifiedBindingSnapshot.value
      if (snapshot.server !== server || snapshot.userId !== currentUserId.trim()) {
        clearVerificationState()
        // Say why Save went grey instead of silently disabling it.
        verificationInvalidated.value = true
      }
    }
  )

  return {
    data,
    isCreating,
    generatedCode,
    showEditDialog,
    showVerifyDialog,
    showDeleteDialog,
    userIdInput,
    userIdError,
    verificationTriggered,
    verificationInvalidated,
    editTarget,
    deleteTarget,
    isSaving,
    isDeleting,
    isVerifying,
    settingDefaultKey,
    setDefaultBinding,
    allowCNMysekai,
    regionLabels,
    regionOptions,
    setEditDialogOpen,
    setVerifyDialogOpen,
    startAdd,
    startEdit,
    confirmDelete,
    handleDelete,
    handleEditSave,
    handleVerify,
    clearUidError,
    copyCodeToClipboard,
  }
}
