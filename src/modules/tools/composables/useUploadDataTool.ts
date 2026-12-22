import { ref, watch } from "vue"
import { toast } from "vue-sonner"
import { useI18n } from "vue-i18n"
import { useUserStore } from "@/shared/stores/user"
import type { UploadDataType } from "@/types"
import { useRetryWait } from "@/composables/useRetryWait"
import { extractErrorMessage, readApiErrorStatus } from "@/lib/error-utils"
import { readRetryAfter } from "@/lib/retry-after"
import { uploadManualData } from "@/modules/user-settings/api/file-upload"
import { markUploadedDataAvailable } from "@/shared/sekai/user-snapshot/upload-availability"
import { useUploadDataAccounts } from "@/modules/tools/composables/useUploadDataAccounts"
import { describeOversizedUpload, describeUploadFailure, isOversizedRefusal } from "@/modules/tools/lib/upload-limits"

export function useUploadDataTool() {
  const { t } = useI18n()
  const userStore = useUserStore()

  // Suite (the account data every feature reads) is the primary upload;
  // MySekai is an explicit choice.
  const fileDataType = ref<UploadDataType>("suite")
  const selectedFile = ref<File | null>(null)
  const selectedFileName = ref("")
  /** Why the chosen file cannot be uploaded, whatever the account; empty while it can. */
  const fileError = ref("")
  const isSubmittingFile = ref(false)
  const uploadProgress = ref(0)
  const uploadStatus = ref("")
  const fileInputElement = ref<HTMLInputElement | null>(null)
  const { seconds: retryWaitSeconds, start: startRetryWait } = useRetryWait()

  const {
    selectedAccountKey,
    uploadAccounts,
    selectedAccount,
    targetsLoading,
    targetsFailed,
    disabledReason,
    disabledReasonKind,
    hasVerifiedQQ,
    isCNMySekaiForbidden,
    canSelectSuiteDataType,
    canSelectMySekaiDataType,
    loadUploadTargets,
  } = useUploadDataAccounts(userStore, fileDataType)

  // Without a verified QQ binding every mysekai option is hidden — force a
  // defaulted mysekai selection back to suite.
  watch(
    [hasVerifiedQQ, fileDataType],
    () => {
      if (hasVerifiedQQ.value) {
        return
      }
      if (fileDataType.value === "mysekai") {
        fileDataType.value = "suite"
      }
    },
    { immediate: true },
  )

  /** Forgets the last upload's outcome: it was about another file, account or data type. */
  function resetUploadOutcome() {
    if (isSubmittingFile.value) return
    uploadProgress.value = 0
    uploadStatus.value = ""
  }

  // A "success" bar left over from the previous target reads as the current
  // one's state: drop it when the target changes or the tab becomes unusable.
  watch([selectedAccountKey, fileDataType, disabledReasonKind], resetUploadOutcome)

  function onFileChange(event: Event) {
    const target = event.target
    if (!(target instanceof HTMLInputElement)) {
      fileInputElement.value = null
      selectedFile.value = null
      selectedFileName.value = ""
      fileError.value = ""
      return
    }
    fileInputElement.value = target
    resetUploadOutcome()
    selectedFile.value = target.files?.[0] ?? null
    selectedFileName.value = selectedFile.value?.name ?? ""
    fileError.value = selectedFile.value ? describeOversizedUpload(selectedFile.value) : ""
  }

  function dataTypeLabel(value: UploadDataType): string {
    switch (value) {
      case "suite":
        return t("tools.uploadData.dataTypes.suite")
      case "mysekai":
        return t("tools.uploadData.dataTypes.mysekai")
    }
  }

  async function submitFileUpload() {
    if (isSubmittingFile.value || fileError.value || retryWaitSeconds.value > 0) return
    if (disabledReason.value) {
      toast.warning(disabledReason.value)
      return
    }

    const account = selectedAccount.value
    if (!account || !account.canUpload) {
      toast.warning(t("tools.uploadData.toast.selectAccount"))
      return
    }
    if (!account.writable.has(fileDataType.value)) {
      toast.warning(t("tools.uploadData.toast.dataTypeNotWritable"))
      return
    }

    const file = selectedFile.value
    if (!file) {
      toast.warning(t("tools.uploadData.toast.selectFile"))
      return
    }

    if (isCNMySekaiForbidden.value) {
      toast.error(t("tools.uploadData.toast.operationForbiddenTitle"), {
        description: t("tools.uploadData.toast.operationForbiddenDescription"),
      })
      return
    }

    isSubmittingFile.value = true
    uploadProgress.value = 0
    uploadStatus.value = t("tools.uploadData.uploadStatus.uploading", {
      dataType: dataTypeLabel(fileDataType.value),
    })

    try {
      await uploadManualData(
        account.server,
        account.uid,
        fileDataType.value,
        file,
        (progress) => {
          uploadProgress.value = progress
        },
      )

      uploadStatus.value = t("tools.uploadData.uploadStatus.success")
      uploadProgress.value = 100
      // The deck page may have this account flagged "no data uploaded"; it
      // reads only the Suite upload, whatever the deck mode.
      if (fileDataType.value === "suite") {
        markUploadedDataAvailable(account.server, account.uid, "suite")
      }
      selectedFile.value = null
      selectedFileName.value = ""
      if (fileInputElement.value) {
        fileInputElement.value.value = ""
      }
      toast.success(t("tools.uploadData.toast.uploadSuccessTitle"))
    } catch (error: unknown) {
      // A stuck bar at 100% after a 403 reads as "uploaded"; reset it.
      uploadProgress.value = 0
      uploadStatus.value = t("tools.uploadData.uploadStatus.failed")
      // A 403 means the target is no longer writable for this user (grant
      // lapsed or revoked, binding changed): the list is stale, not the
      // session. Re-read the targets once and say why; never force a login.
      if (readApiErrorStatus(error) === 403) {
        void loadUploadTargets()
        toast.error(t("tools.uploadData.toast.uploadForbiddenTitle"), {
          description: extractErrorMessage(error, t("tools.uploadData.toast.uploadForbiddenDescription")),
        })
        return
      }
      const description = describeUploadFailure(error, file)
      if (isOversizedRefusal(error)) {
        fileError.value = description
      }
      const wait = readRetryAfter(error)
      if (wait) {
        startRetryWait(wait)
      }
      toast.error(t("tools.uploadData.toast.uploadFailedTitle"), { description })
    } finally {
      isSubmittingFile.value = false
    }
  }

  return {
    fileDataType,
    isSubmittingFile,
    uploadProgress,
    uploadStatus,
    selectedFileName,
    fileError,
    retryWaitSeconds,
    uploadAccounts,
    selectedAccount,
    selectedAccountKey,
    targetsLoading,
    targetsFailed,
    disabledReason,
    disabledReasonKind,
    hasVerifiedQQ,
    isCNMySekaiForbidden,
    canSelectSuiteDataType,
    canSelectMySekaiDataType,
    loadUploadTargets,
    onFileChange,
    resetUploadOutcome,
    submitFileUpload,
  }
}
