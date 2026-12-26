import { toast } from "vue-sonner"
import {
  banUser,
  deleteUser,
  forceLogout,
  resetPassword,
  restoreUser,
  unbanUser,
  updateUserEmail,
  updateUserRole,
} from "@/modules/admin-users/api/user"
import { revokeUserOAuth } from "@/modules/admin-users/api/oauth"
import type { UserRole } from "@/types/common"
import type { CreateActionsParams } from "@/modules/admin-users/composables/useAdminUserDetailActionTypes"
import { roleLabel } from "@/modules/admin-users/constants"
import {
  describeBanLeftovers,
  describeEmailUpdateError,
  describeRemainingSignIn,
  describeTemporaryPasswordGone,
} from "@/modules/admin-users/lib/action-outcome"
import { confirmedEmail, isValidEmail } from "@/lib/email"
import { focusInvalidField } from "@/lib/form-focus"
import { translate } from "@/shared/i18n"

export const ADMIN_USER_EMAIL_FIELD_ID = "admin-user-new-email"

export function createAdminUserDetailPrimaryActions({
  userId,
  state,
  runTask,
  runAction,
  loaders,
}: CreateActionsParams) {
  const { refs } = state
  const strictRefreshOptions = { throwOnError: true, notifyOnError: false } as const
  // Actions the info tab runs from a ConfirmDialog: the dialog shows the
  // failure inline and stays open, so these rethrow instead of toasting.
  const confirmedActionOptions = { throwOnError: true } as const

  function sessionsWarning(titleKey: string, result: { clearedSessions?: boolean }) {
    return result.clearedSessions === false
      ? { title: translate(titleKey), description: translate("adminUsers.outcome.sessionsMaybeLeft") }
      : null
  }

  /** A password or an address that may not have lasted says more than sessions that are left. */
  function changeWarning(unconfirmedKey: string, sessionsKey: string, result: { changeUnconfirmed?: boolean; clearedSessions?: boolean }) {
    const sessions = sessionsWarning(sessionsKey, result)
    if (!result.changeUnconfirmed) return sessions
    const description = translate("adminUsers.outcome.changeUnconfirmed")
    return {
      title: translate(unconfirmedKey),
      description: sessions ? `${description}\n${sessions.title}` : description,
    }
  }

  async function handleBan() {
    await runAction(translate("adminUsers.detail.toast.banFailedTitle"), () => banUser(userId()), {
      ...confirmedActionOptions,
      successMessage: translate("adminUsers.detail.toast.banSuccess"),
      warning: (result) => {
        const description = describeBanLeftovers(result, translate)
        return description ? { title: translate("adminUsers.detail.toast.banIncompleteTitle"), description } : null
      },
      afterSuccess: () => loaders.loadUser(strictRefreshOptions),
    })
  }

  async function handleUnban() {
    await runAction(translate("adminUsers.detail.toast.unbanFailedTitle"), () => unbanUser(userId()), {
      successMessage: translate("adminUsers.detail.toast.unbanSuccess"),
      afterSuccess: () => loaders.loadUser(strictRefreshOptions),
    })
  }

  async function handleForceLogout() {
    await runAction(translate("adminUsers.detail.toast.forceLogoutFailedTitle"), () => forceLogout(userId()), {
      ...confirmedActionOptions,
      successMessage: translate("adminUsers.detail.toast.forceLogoutSuccess"),
      warning: (result) => sessionsWarning("adminUsers.detail.toast.forceLogoutIncompleteTitle", result),
    })
  }

  /** `onDeleted` leaves the page, unless the admin has already gone elsewhere. */
  async function handleDelete(confirmUserId: string, onDeleted: () => Promise<void>) {
    await runAction(translate("adminUsers.detail.toast.deleteFailedTitle"), () => deleteUser(userId(), confirmUserId), {
      ...confirmedActionOptions,
      successMessage: translate("adminUsers.detail.toast.deleteSuccess"),
      afterSuccess: onDeleted,
    })
  }

  async function handleRestore() {
    await runAction(translate("adminUsers.detail.toast.restoreFailedTitle"), () => restoreUser(userId()), {
      successMessage: translate("adminUsers.detail.toast.restoreSuccess"),
      afterSuccess: () => loaders.loadUser(strictRefreshOptions),
    })
  }

  async function handleResetPassword() {
    await runAction(translate("adminUsers.detail.toast.resetPasswordFailedTitle"), () => resetPassword(userId()), {
      ...confirmedActionOptions,
      warning: (result, left) => {
        const warning = changeWarning(
          "adminUsers.detail.toast.resetPasswordUnconfirmedTitle",
          "adminUsers.detail.toast.resetPasswordIncompleteTitle",
          result,
        )
        if (!left || !result.temporaryPassword) return warning
        // The reset has to be repeated without the password: sessions that are
        // left matter only when it was not lost.
        const gone = describeTemporaryPasswordGone(translate)
        return warning && result.changeUnconfirmed
          ? { title: warning.title, description: `${warning.description}\n${gone.description}` }
          : gone
      },
      // On the page the dialog with the password or the toast below says it.
      successMessage: (left) => left ? translate("adminUsers.detail.toast.resetPasswordSuccess") : undefined,
      afterSuccess: (result) => {
        if (result.temporaryPassword) {
          refs.temporaryPassword.value = result.temporaryPassword
          return
        }
        if (result.changeUnconfirmed) return
        toast.success(translate("adminUsers.detail.toast.resetPasswordSuccess"), {
          description: translate("adminUsers.detail.toast.resetPasswordNextStep"),
        })
      },
    })
  }

  async function handleRoleChange(role: UserRole) {
    await runAction(translate("adminUsers.detail.toast.updateRoleFailedTitle"), () => updateUserRole(userId(), role), {
      ...confirmedActionOptions,
      successMessage: translate("adminUsers.detail.toast.updateRoleSuccess", {
        role: roleLabel(role, translate),
      }),
      afterSuccess: () => loaders.loadUser(strictRefreshOptions),
    })
  }

  function openEmailEdit() {
    if (!refs.user.value) return
    refs.editEmail.value = confirmedEmail(refs.user.value.userData.emailInfo?.email)
    refs.editEmailError.value = ""
    refs.emailDialogOpen.value = true
  }

  /** Typing clears the inline message; the next save validates again. */
  function updateEditEmail(value: string) {
    refs.editEmail.value = value
    refs.editEmailError.value = ""
  }

  /** Checks the address, then asks: the confirmation names the old and the new one. */
  function requestEmailUpdate() {
    const email = refs.editEmail.value.trim()
    const current = confirmedEmail(refs.user.value?.userData.emailInfo?.email)
    const problem = !isValidEmail(email)
      ? "adminUsers.detail.dialog.email.invalid"
      : email.toLowerCase() === current.toLowerCase() && email.toLowerCase() !== refs.unconfirmedEmail.value.toLowerCase()
        ? "adminUsers.detail.dialog.email.unchanged"
        : null
    if (problem) {
      refs.editEmailError.value = translate(problem)
      focusInvalidField(ADMIN_USER_EMAIL_FIELD_ID)
      return
    }
    refs.editEmailError.value = ""
    refs.emailChange.value = { from: current, to: email }
    refs.emailConfirmOpen.value = true
  }

  /** Runs from that confirmation, which reports a failure inline. */
  async function handleEmailUpdate() {
    const email = refs.emailChange.value.to
    await runAction(translate("adminUsers.detail.toast.updateEmailFailedTitle"), () => updateUserEmail(userId(), email), {
      ...confirmedActionOptions,
      successMessage: translate("adminUsers.detail.toast.updateEmailSuccess"),
      describeFailure: (error) => describeEmailUpdateError(error, translate),
      warning: (result) => changeWarning(
        "adminUsers.detail.toast.updateEmailUnconfirmedTitle",
        "adminUsers.detail.toast.updateEmailIncompleteTitle",
        result,
      ),
      note: (result) => describeRemainingSignIn(result.remainingSignInMethods, translate),
      afterSuccess: async (result) => {
        refs.unconfirmedEmail.value = result.changeUnconfirmed ? email : ""
        refs.emailDialogOpen.value = false
        await loaders.loadUser(strictRefreshOptions)
      },
    })
  }

  /** Runs from the OAuth tab's ConfirmDialog, which reports a failure inline. */
  async function handleRevokeOAuth() {
    await runTask(translate("adminUsers.detail.toast.revokeOAuthFailedTitle"), () => revokeUserOAuth(userId()), {
      ...confirmedActionOptions,
      successMessage: translate("adminUsers.detail.toast.revokeOAuthSuccess"),
      afterSuccess: () => loaders.loadOAuth(strictRefreshOptions),
    })
  }

  return {
    handleBan,
    handleUnban,
    handleForceLogout,
    handleDelete,
    handleRestore,
    handleResetPassword,
    handleRoleChange,
    openEmailEdit,
    updateEditEmail,
    requestEmailUpdate,
    handleEmailUpdate,
    handleRevokeOAuth,
  }
}
