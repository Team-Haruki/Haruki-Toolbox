import { toast } from "vue-sonner"
import type { Ref } from "vue"
import { extractErrorMessage, shouldReportError } from "@/lib/error-utils"
import { createLogger } from "@/lib/logger"
import { translate } from "@/shared/i18n"
import { showPersistentWarning } from "@/shared/lib/admin/persistent-warning"

const logger = createLogger("admin-user-detail")

/** A success with a note takes longer to read than the usual one. */
const NOTE_DURATION = 12_000

export interface ActionOptions<T = void> {
  /** A function when it depends on whether the admin has left the page. */
  successMessage?: string | ((left: boolean) => string | undefined)
  /** What the admin should know about a success, below that message or the warning. */
  note?: (result: T) => string | null
  /**
   * What the action left undone although it answered with success. Shown as a
   * lasting warning in place of the success toast, whatever `afterSuccess` does.
   */
  warning?: (result: T, left: boolean) => { title: string; description: string } | null
  /** Brings the page up to date: not run once the admin has left it. */
  afterSuccess?: (result: T) => Promise<void> | void
  /**
   * Rethrow the task's error instead of showing the error toast. For actions a
   * `ConfirmDialog` runs: it reports the failure inline and stays open. Once
   * the admin has left, the dialog is gone and the toast is shown after all.
   */
  throwOnError?: boolean
  /** The text of the error toast, when the backend's message does not say it well. */
  describeFailure?: (error: unknown) => string
}

export interface LoadOptions<T> {
  errorTitle?: string
  silent?: boolean
  throwOnError?: boolean
  notifyOnError?: boolean
  onSuccess?: (result: T) => void | Promise<void>
  onError?: (error: unknown) => void | Promise<void>
}

/**
 * Runs the loads and the actions of one user's page. An action goes on when
 * the admin leaves the page or opens another user: its result is still told,
 * with the name of the user (`userLabel`) it is about.
 */
export function createAdminUserDetailAsync(actionLoading: Ref<boolean>, taskLoading: Ref<boolean>, userLabel: () => string) {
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
    const user = userLabel()
    const aboutUser = (message: string) => translate("adminUsers.detail.toast.aboutUser", { user, message })
    const hasLeft = () => !isActiveActionGeneration(generation)
    const whereNeeded = (message: string) => (hasLeft() ? aboutUser(message) : message)

    let result: T
    try {
      result = await task()
    } catch (error: unknown) {
      if (options.throwOnError && !hasLeft()) throw error
      if (!shouldReportError(error)) return
      toast.error(whereNeeded(errorTitle), {
        description: options.describeFailure?.(error)
          ?? extractErrorMessage(error, translate("adminUsers.detail.toast.actionFailedFallback")),
      })
      return
    }

    const warning = options.warning?.(result, hasLeft()) ?? null
    const note = options.note?.(result) ?? null
    // Always with the name: it stays when the admin goes on to other pages.
    if (warning) showPersistentWarning(aboutUser(warning.title), note ? `${warning.description}\n${note}` : warning.description)
    const showSuccess = () => {
      const { successMessage } = options
      const message = typeof successMessage === "function" ? successMessage(hasLeft()) : successMessage
      if (message && !warning) toast.success(whereNeeded(message), note ? { description: note, duration: NOTE_DURATION } : undefined)
    }

    if (options.afterSuccess && !hasLeft()) {
      try {
        await options.afterSuccess(result)
      } catch (error: unknown) {
        if (!hasLeft()) {
          logger.error("Post-success callback failed", error)
          const description = extractErrorMessage(error, translate("common.postSuccessWarningDescription"))
          // The note is about what was done, not about what could not be loaded after it.
          toast.warning(translate("common.postSuccessWarningTitle"), note && !warning
            ? { description: `${description}\n${note}`, duration: NOTE_DURATION }
            : { description })
          return
        }
      }
    }
    showSuccess()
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
      if (isActiveLoadRequest(loadRef, requestId, generation)) {
        loadRef.value = false
      }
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
      if (isActiveActionGeneration(generation)) {
        taskLoading.value = false
      }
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
      if (isActiveActionGeneration(generation)) {
        actionLoading.value = false
      }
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
