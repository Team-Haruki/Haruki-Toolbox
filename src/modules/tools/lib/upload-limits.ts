import { classifyTransportError, extractErrorMessage } from "@/lib/error-utils"
import { translate } from "@/shared/i18n"

/** The largest data upload the backend reads (its `max_body_mib`). */
export const MAX_UPLOAD_MIB = 64

/**
 * From here on a lost upload may have been cut off for its size: a refusal
 * before the last byte reaches the page as a 502 or a dropped connection.
 */
const LARGE_UPLOAD_MIB = 8

const mebibytes = (file: Blob) => file.size / 1024 / 1024

/** Why this file cannot be uploaded at all; empty when it can be tried. */
export function describeOversizedUpload(file: Blob): string {
  return mebibytes(file) > MAX_UPLOAD_MIB ? translate("tools.uploadData.fileTab.fileTooLarge", { limit: MAX_UPLOAD_MIB }) : ""
}

/** True when the server refused the file for its size: sending it again cannot help. */
export function isOversizedRefusal(error: unknown): boolean {
  return classifyTransportError(error)?.kind === "tooLarge"
}

export function describeUploadFailure(error: unknown, file: Blob): string {
  if (isOversizedRefusal(error)) {
    return translate("backendMessages.uploadTooLarge")
  }
  const transport = classifyTransportError(error)
  const cutOff = transport?.kind === "network" || transport?.status === 502
  if (cutOff && mebibytes(file) >= LARGE_UPLOAD_MIB) {
    return translate("tools.uploadData.toast.largeUploadCutOff", { size: Math.round(mebibytes(file)) })
  }
  return extractErrorMessage(error, translate("tools.uploadData.toast.uploadFailedFallback"))
}
