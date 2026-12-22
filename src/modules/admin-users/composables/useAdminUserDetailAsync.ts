import { toast } from "vue-sonner"
import type { Ref } from "vue"
import { extractErrorMessage, shouldReportError } from "@/lib/error-utils"
import { createLogger } from "@/lib/logger"
import { translate } from "@/shared/i18n"
import { showPersistentWarning } from "@/shared/lib/admin/persistent-warning"

const logger = createLogger("admin-user-detail")

export interface ActionOptions<T = void> {
  successMessage?: string
  /**
   * What the action left undone although it answered with success. Shown as a
   * lasting warning in place of the success toast, whatever `afterSuccess` does.
   */
  warning?: (result: T) => { title: string; description: string } | null
  afterSuccess?: (result: T) => Promise<void> | void
  successAfterAfterSuccess?: boolean
  /**
   * Rethrow the task's error instead of showing the error toast. For actions a
   * `ConfirmDialog` runs: it reports the failure inline and stays open.
   */
  throwOnError?: boolean
}

export interface LoadOptions<T> {
  errorTitle?: string
  silent?: boolean
  throwOnError?: boolean
  notifyOnError?: boolean
  onSuccess?: (result: T) => void | Promise<void>
  onError?: (error: unknown) => void | Promise<void>
}

export function createAdminUserDetailAsync(actionLoading: Ref<boolean>, taskLoading: Ref<boolean>) {
  const latestLoadRequestIds = new WeakMap<object, number>()
  let loadGeneration = 0
  let actionGeneration = 0

  function nextLoadRequestId(loadRef: object) {
    const nextId = (latestLoadRequestIds.get(loadRef) ?? 0) + 1
    latestLoadRequestIds.set(loadRef, nextId)
    return nextId
  }

  function isLatestLoadRequest(loadRef: object, requestId: number) {
    return latestLoadRequestIds.get(loadRef) === requestId
  }

  function isActiveLoadRequest(loadRef: object, requestId: number, generation: number) {
    return loadGeneration === generation && isLatestLoadRequest(loadRef, requestId)
  }

  function invalidateLoads() {
    loadGeneration += 1
  }

  function isActiveActionGeneration(generation: number) {
    return actionGeneration === generation
  }

  function invalidateActions() {
    actionGeneration += 1
    actionLoading.value = false
    taskLoading.value = false
  }

  async function executeTask<T>(
    errorTitle: string,
    task: () => Promise<T>,
    options: ActionOptions<T> = {},
    generation: number
  ) {
    let result: T
    try {
      result = await task()
    } catch (error: unknown) {
      if (!isActiveActionGeneration(generation)) return
      if (options.throwOnError) throw error
      if (!shouldReportError(error)) return
      toast.error(errorTitle, {
        description: extractErrorMessage(error, translate("adminUsers.detail.toast.actionFailedFallback")),
      })
      return
    }

    if (!isActiveActionGeneration(generation)) return
    const warning = options.warning?.(result) ?? null
    if (warning) showPersistentWarning(warning.title, warning.description)
    const successMessage = warning ? undefined : options.successMessage

    const successAfterAfterSuccess = options.successAfterAfterSuccess ?? true
    if (!successAfterAfterSuccess && successMessage) {
      toast.success(successMessage)
    }

    let afterSuccessFailed = false
    if (options.afterSuccess) {
      try {
        await options.afterSuccess(result)
      } catch (error: unknown) {
        if (!isActiveActionGeneration(generation)) return
        afterSuccessFailed = true
        logger.error("Post-success callback failed", error)
        toast.warning(translate("common.postSuccessWarningTitle"), {
          description: extractErrorMessage(error, translate("common.postSuccessWarningDescription")),
        })
      }
    }

    if (!isActiveActionGeneration(generation)) return
    if (successAfterAfterSuccess && successMessage && !afterSuccessFailed) {
      toast.success(successMessage)
    }
  }

  async function runLoad<T>(
    loadRef: { value: boolean },
    task: () => Promise<T>,
    options: LoadOptions<T> = {}
  ) {
    const generation = loadGeneration
    const requestId = nextLoadRequestId(loadRef)
    loadRef.value = true
    try {
      const result = await task()
      if (!isActiveLoadRequest(loadRef, requestId, generation)) return
      if (options.onSuccess) {
        await options.onSuccess(result)
      }
    } catch (error: unknown) {
      if (!isActiveLoadRequest(loadRef, requestId, generation)) return
      if (options.onError) {
        await options.onError(error)
      }
      const notifyOnError = options.notifyOnError ?? !options.silent
      if (notifyOnError && options.errorTitle && shouldReportError(error)) {
        toast.error(options.errorTitle, {
          description: extractErrorMessage(error, translate("adminUsers.detail.toast.actionFailedFallback")),
        })
      }
      if (options.throwOnError) {
        throw error
      }
    } finally {
      if (!isActiveLoadRequest(loadRef, requestId, generation)) return
      loadRef.value = false
    }
  }

  async function runTask<T>(
    errorTitle: string,
    task: () => Promise<T>,
    options: ActionOptions<T> = {}
  ) {
    const generation = actionGeneration
    if (taskLoading.value) return
    taskLoading.value = true
    try {
      await executeTask(errorTitle, task, options, generation)
    } finally {
      if (!isActiveActionGeneration(generation)) return
      taskLoading.value = false
    }
  }

  async function runAction<T>(
    errorTitle: string,
    task: () => Promise<T>,
    options: ActionOptions<T> = {}
  ) {
    const generation = actionGeneration
    if (actionLoading.value) return
    actionLoading.value = true
    try {
      await executeTask(errorTitle, task, options, generation)
    } finally {
      if (!isActiveActionGeneration(generation)) return
      actionLoading.value = false
    }
  }

  return {
    runLoad,
    runTask,
    runAction,
    invalidateLoads,
    invalidateActions,
  }
}
