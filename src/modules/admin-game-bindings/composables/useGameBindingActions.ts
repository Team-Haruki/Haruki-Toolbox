import { ref, type Ref } from "vue"
import { useI18n } from "vue-i18n"
import { TranslatedError } from "@/lib/translated-error"
import { runAsyncAction } from "@/composables/useAsyncAction"
import {
  batchDeleteGameBindings,
  deleteGlobalGameBinding,
  reassignGlobalGameBinding,
  type GlobalGameBinding,
} from "@/modules/admin-game-bindings/api/binding"
import { updateGameAccountBinding } from "@/modules/admin-users/api/game-binding"
import { buildBatchDeleteReport } from "@/modules/admin-game-bindings/lib/batch-delete-report"
import { toBindingKey } from "@/modules/admin-game-bindings/lib/management-meta"
import { isBatchComplete, type AdminBatchReport } from "@/shared/lib/admin/batch-result"
import type { MysekaiDataPrivacySettings, SekaiRegion, SuiteDataPrivacySettings } from "@/types/store"

type ParsedBinding = {
  server: SekaiRegion
  gameUserId: string
}

type UseGameBindingActionsOptions = {
  bindings: Ref<GlobalGameBinding[]>
  serverLabel: (server: string) => string
  loadBindings: () => Promise<void>
  selected: Ref<Set<string>>
  parseSelectedBindings: () => ParsedBinding[]
  editDialogOpen: Ref<boolean>
  editTargetUserId: Ref<string>
  editServer: Ref<SekaiRegion>
  editGameUserId: Ref<string>
  editOriginalServer: Ref<SekaiRegion>
  editOriginalGameUserId: Ref<string>
  editSuite: Ref<SuiteDataPrivacySettings>
  editMysekai: Ref<MysekaiDataPrivacySettings>
  isEditMode: Ref<boolean>
}

type RunActionOptions<T> = {
  successMessage?: string | ((result: T) => string | null)
  errorTitle: string
  onSuccess?: (result: T) => void | Promise<void>
  /** Rethrow instead of toasting: the ConfirmDialog running it reports the failure inline. */
  throwOnError?: boolean
}

export function useGameBindingActions(options: UseGameBindingActionsOptions) {
  const { t } = useI18n()
  const reassignDialogOpen = ref(false)
  const reassignTarget = ref<GlobalGameBinding | null>(null)
  const reassignTargetUserId = ref("")
  const actionLoading = ref(false)

  // The bindings the last batch left in place; kept until it is dismissed.
  const batchReport = ref<AdminBatchReport | null>(null)

  const deleteDialogOpen = ref(false)
  const deleteTarget = ref<GlobalGameBinding | null>(null)

  async function runAction<T>(task: () => Promise<T>, actionOptions: RunActionOptions<T>) {
    await runAsyncAction(actionLoading, task, {
      successMessage: actionOptions.successMessage,
      successAfterOnSuccess: true,
      errorTitle: actionOptions.errorTitle,
      fallbackError: actionOptions.errorTitle,
      throwOnError: actionOptions.throwOnError,
      onSuccess: actionOptions.onSuccess,
    })
  }

  function openDeleteConfirm(binding: GlobalGameBinding) {
    deleteTarget.value = binding
    deleteDialogOpen.value = true
  }

  /** Runs from the delete ConfirmDialog, which closes itself on success and shows a failure inline. */
  async function handleDelete() {
    const target = deleteTarget.value
    if (!target) return

    await runAction(
      () => deleteGlobalGameBinding(target.server, target.gameUserId),
      {
        throwOnError: true,
        successMessage: t("adminGameBindings.toast.unbound"),
        errorTitle: t("adminGameBindings.toast.unbindFailedTitle"),
        onSuccess: async () => {
          deleteTarget.value = null
          await options.loadBindings()
        },
      }
    )
  }

  function openReassign(binding: GlobalGameBinding) {
    reassignTarget.value = binding
    reassignTargetUserId.value = ""
    reassignDialogOpen.value = true
  }

  async function handleReassign() {
    const target = reassignTarget.value
    const targetUserId = reassignTargetUserId.value.trim()
    if (!target || !targetUserId) return

    await runAction(
      () => reassignGlobalGameBinding(target.server, target.gameUserId, targetUserId),
      {
        successMessage: t("adminGameBindings.toast.reassigned"),
        errorTitle: t("adminGameBindings.toast.reassignFailedTitle"),
        onSuccess: async () => {
          reassignDialogOpen.value = false
          reassignTarget.value = null
          await options.loadBindings()
        },
      }
    )
  }

  /** Runs from the batch ConfirmDialog; an unusable selection is reported inline like a failure. */
  async function handleBatchDelete() {
    if (options.selected.value.size === 0) return

    const items = options.parseSelectedBindings()

    if (items.length === 0) {
      throw new TranslatedError(t("adminGameBindings.toast.invalidSelectedRecords"))
    }

    batchReport.value = null
    await runAction(
      () => batchDeleteGameBindings(items),
      {
        throwOnError: true,
        successMessage: (outcome) => isBatchComplete(outcome)
          ? t("adminGameBindings.toast.batchUnbound", { count: outcome.succeeded })
          : null,
        errorTitle: t("adminGameBindings.toast.batchUnbindFailedTitle"),
        onSuccess: async (outcome) => {
          // Set before the reload: the report must not depend on it.
          batchReport.value = buildBatchDeleteReport(outcome, options.serverLabel, t)
          await options.loadBindings()
          // Loading the list clears the selection; what failed and is still
          // listed stays selected, ready for a retry.
          const failedKeys = new Set(outcome.failed.map((item) => toBindingKey(item)))
          options.selected.value = new Set(options.bindings.value.map((binding) => toBindingKey(binding)).filter((key) => failedKeys.has(key)))
        },
      }
    )
  }

  async function handleSaveBinding() {
    const targetUserId = options.editTargetUserId.value.trim()
    const gameUserId = (options.isEditMode.value
      ? options.editOriginalGameUserId.value
      : options.editGameUserId.value).trim()
    const server = options.isEditMode.value
      ? options.editOriginalServer.value
      : options.editServer.value
    if (!targetUserId || !gameUserId) return

    await runAction(
      () =>
        updateGameAccountBinding(targetUserId, server, gameUserId, {
          suite: options.editSuite.value,
          mysekai: options.editMysekai.value,
        }),
      {
        successMessage: options.isEditMode.value
          ? t("adminGameBindings.toast.bindingUpdated")
          : t("adminGameBindings.toast.bindingCreated"),
        errorTitle: t("adminGameBindings.toast.saveFailedTitle"),
        onSuccess: async () => {
          options.editDialogOpen.value = false
          await options.loadBindings()
        },
      }
    )
  }

  return {
    reassignDialogOpen,
    reassignTarget,
    reassignTargetUserId,
    actionLoading,
    batchReport,
    deleteDialogOpen,
    deleteTarget,
    openDeleteConfirm,
    handleDelete,
    openReassign,
    handleReassign,
    handleBatchDelete,
    handleSaveBinding,
  }
}
