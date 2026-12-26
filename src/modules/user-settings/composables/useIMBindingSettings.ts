import { computed, nextTick, ref } from "vue"
import { toast } from "vue-sonner"
import { useI18n } from "vue-i18n"
import { runAsyncAction } from "@/composables/useAsyncAction"
import { useTurnstileToken } from "@/composables/useTurnstileToken"
import { describeError, isBackendMessage } from "@/lib/error-utils"
import { currentSessionEpoch } from "@/core/session/local-session"
import { useUserStore } from "@/shared/stores/user"
import {
  bindQQOfAccountEmail,
  clearSocialPlatformBinding,
  sendQQMailVerificationCode,
  verifyQQ,
} from "@/modules/user-settings/api/im-binding"
import { qqOfAccountEmail } from "@/modules/user-settings/lib/account-email-qq"
import { resolveRequiredUserId } from "@/modules/user-settings/lib/current-user"
import { extractUpdatedSocial } from "@/modules/user-settings/lib/im-binding-response"
import { validateSocialAccountId } from "@/modules/user-settings/lib/social-account-validation"
import { CLOUDFLARE_TURNSTILE_ENABLED } from "@/config/turnstile"

const QQ_PLATFORM = "qq"

/** DOM ids of the binding form fields; validation focuses them. */
export const IM_BINDING_ACCOUNT_INPUT_ID = "im-binding-account"
export const IM_BINDING_CODE_INPUT_ID = "im-binding-code"

export function useIMBindingSettings() {
  const { t } = useI18n()
  const userStore = useUserStore()

  const current = computed(() => userStore.socialPlatformInfo)
  const isTurnstileEnabled = CLOUDFLARE_TURNSTILE_ENABLED
  const isEmailVerified = computed(() => userStore.emailInfo?.verified === true)
  const canRetryCurrentVerification = computed(() => current.value?.platform === QQ_PLATFORM && !current.value.verified)
  /** The QQ number that can be bound without a code; "" when there is none. */
  const accountEmailQQ = computed(() =>
    isEmailVerified.value && !current.value ? qqOfAccountEmail(userStore.emailInfo?.email) : ""
  )
  const sending = ref(false)
  const bindingAccountEmail = ref(false)
  const clearing = ref(false)
  const qqInputCode = ref("")
  const verifying = ref(false)
  const account = ref("")
  const showCodeDialog = ref(false)
  /** Inline error under the account field (card); empty when valid. */
  const accountError = ref("")
  /** Inline error under the send button (card) for server failures. */
  const sendError = ref("")
  /** Inline error inside the verification dialog; the dialog stays open. */
  const dialogError = ref("")
  const {
    turnstileToken,
    onTurnstileVerify,
    onTurnstileInvalid,
    resetTurnstileState,
    triggerTurnstile,
  } = useTurnstileToken()

  function requireUserId(actionTitle = t("userSettings.common.actionFailedTitle")): string | null {
    return resolveRequiredUserId(userStore.userId, actionTitle)
  }

  function ensureEmailVerified(): boolean {
    if (isEmailVerified.value) {
      return true
    }

    toast.error(t("userSettings.imBinding.toast.emailNotVerifiedTitle"), {
      description: t("userSettings.imBinding.toast.emailNotVerifiedDescription"),
    })
    return false
  }

  function focusElement(id: string) {
    void nextTick(() => {
      document.getElementById(id)?.focus()
    })
  }

  function clearAccountError() {
    accountError.value = ""
    sendError.value = ""
  }

  function clearDialogError() {
    dialogError.value = ""
  }

  async function sendQQVerificationCode(userId: string, accountId: string) {
    if (isTurnstileEnabled && !turnstileToken.value) {
      sendError.value = t("turnstile.required")
      triggerTurnstile()
      return
    }

    const challengeToken = isTurnstileEnabled ? (turnstileToken.value ?? undefined) : undefined
    sendError.value = ""
    const response = await runAsyncAction(
      sending,
      () => sendQQMailVerificationCode(userId, accountId, challengeToken),
      {
        errorTitle: t("userSettings.imBinding.toast.sendFailedTitle"),
        onError(error) {
          sendError.value = describeError(error, t("userSettings.imBinding.toast.sendFailedFallback")).message
        },
      }
    )
    resetTurnstileState()
    if (!response) return

    toast.success(t("userSettings.imBinding.toast.verificationCodeSentTitle"), {
      description: t("userSettings.imBinding.toast.verificationCodeSentDescription", { account: accountId }),
    })
    qqInputCode.value = ""
    dialogError.value = ""
    showCodeDialog.value = true
  }

  /** Validates the account field inline; returns the trimmed id or null. */
  function validateAccount(accountId: string): string | null {
    if (!accountId) {
      accountError.value = t("userSettings.imBinding.toast.missingQQAccountDescription")
      focusElement(IM_BINDING_ACCOUNT_INPUT_ID)
      return null
    }

    if (validateSocialAccountId(QQ_PLATFORM, accountId)) {
      accountError.value = t("userSettings.imBinding.toast.invalidQQAccountDescription")
      focusElement(IM_BINDING_ACCOUNT_INPUT_ID)
      return null
    }
    accountError.value = ""
    return accountId
  }

  async function handleVerify() {
    if (!ensureEmailVerified()) return

    const userId = requireUserId()
    if (!userId) return

    const accountId = validateAccount(account.value.trim())
    if (!accountId) return

    await sendQQVerificationCode(userId, accountId)
  }

  /** Binds the QQ number of the account's address, or goes on to the code when the address no longer proves it. */
  async function handleBindAccountEmail() {
    const qq = accountEmailQQ.value
    const userId = requireUserId()
    if (!qq || !userId || sending.value) return

    clearAccountError()
    const epoch = currentSessionEpoch()
    let needsCode = false
    const response = await runAsyncAction(bindingAccountEmail, () => bindQQOfAccountEmail(userId), {
      errorTitle: t("userSettings.imBinding.toast.verifyFailedTitle"),
      onError(error) {
        needsCode = isBackendMessage(error, "qqNeedsCode")
        if (!needsCode) {
          sendError.value = describeError(error, t("userSettings.common.actionFailedTitle")).message
        }
      },
    })

    // Signed out in the meantime: the answer is about an account that is gone from here.
    if (epoch !== currentSessionEpoch()) return
    if (needsCode) {
      account.value = qq
      await sendQQVerificationCode(userId, qq)
      return
    }
    if (!response) return

    const updated = extractUpdatedSocial(response)
    if (!updated) {
      sendError.value = t("userSettings.imBinding.toast.incompleteResponseDescription")
      return
    }
    userStore.setUser({ socialPlatformInfo: updated })
    toast.success(t("userSettings.imBinding.toast.verifySuccessTitle"))
  }

  async function handleRetryCurrentVerification() {
    if (!ensureEmailVerified()) return

    const userId = requireUserId()
    const currentBinding = current.value
    if (!userId || !currentBinding || !canRetryCurrentVerification.value) return

    const accountId = currentBinding.userId.trim()
    if (!accountId) {
      sendError.value = t("userSettings.imBinding.toast.missingQQAccountDescription")
      return
    }

    account.value = accountId

    await sendQQVerificationCode(userId, accountId)
  }

  async function handleDialogVerify() {
    if (!ensureEmailVerified()) return

    const userId = requireUserId()
    if (!userId) return

    const inputCode = qqInputCode.value.trim()
    if (!inputCode) {
      dialogError.value = t("userSettings.imBinding.toast.inputQQCodeDescription")
      focusElement(IM_BINDING_CODE_INPUT_ID)
      return
    }

    dialogError.value = ""
    const response = await runAsyncAction(
      verifying,
      () => verifyQQ(userId, account.value.trim(), inputCode),
      {
        errorTitle: t("userSettings.imBinding.toast.verifyFailedTitle"),
        onError(error) {
          dialogError.value = describeError(error, t("userSettings.imBinding.toast.verifyFailedFallback")).message
          focusElement(IM_BINDING_CODE_INPUT_ID)
        },
      }
    )
    if (!response) return

    const updated = extractUpdatedSocial(response)
    if (!updated) {
      dialogError.value = t("userSettings.imBinding.toast.incompleteResponseDescription")
      return
    }
    userStore.setUser({ socialPlatformInfo: updated })

    toast.success(t("userSettings.imBinding.toast.verifySuccessTitle"))
    showCodeDialog.value = false
    resetTurnstileState()
  }

  /**
   * Removes the current social binding. Rejects on failure so the confirm
   * dialog stays open with the reason; never toasts the failure itself.
   */
  async function handleUnbind() {
    if (!ensureEmailVerified()) return

    const userId = requireUserId()
    if (!userId) return

    const response = await runAsyncAction(clearing, () => clearSocialPlatformBinding(userId), {
      errorTitle: t("userSettings.common.actionFailedTitle"),
      throwOnError: true,
    })
    if (!response) return

    // The backend deletes the query authorizations along with the binding.
    userStore.setUser({ socialPlatformInfo: null, authorizeSocialPlatformInfo: [] })
    toast.success(t("userSettings.imBinding.toast.unboundSuccessTitle"))
  }

  return {
    current,
    isTurnstileEnabled,
    isEmailVerified,
    canRetryCurrentVerification,
    accountEmailQQ,
    sending,
    bindingAccountEmail,
    clearing,
    qqInputCode,
    verifying,
    account,
    accountError,
    sendError,
    dialogError,
    showCodeDialog,
    turnstileToken,
    onTurnstileVerify,
    onTurnstileInvalid,
    clearAccountError,
    clearDialogError,
    handleVerify,
    handleBindAccountEmail,
    handleRetryCurrentVerification,
    handleDialogVerify,
    handleUnbind,
  }
}
