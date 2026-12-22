import { isAxiosError } from "axios"
import { isSekaiRegion } from "@/lib/sekai-region"

export type MissingUploadDataType = "suite" | "mysekai" | "profile"

/**
 * Only missing game data qualifies: an uploaded Suite/MySekai snapshot the
 * account never uploaded, or a realtime profile the backend has no player
 * record for. Binding/CDN/proxy 404s do not.
 */
export function getMissingUploadDataType(error: unknown): MissingUploadDataType | null {
  if (!isAxiosError<{ message?: unknown }>(error) || error.response?.status !== 404) {
    return null
  }
  const message = error.response.data?.message
  if (typeof message !== "string" || !/^(player|suite|mysekai) data not found\.?$/i.test(message.trim())) {
    return null
  }
  const path = (error.config?.url ?? "").split(/[?#]/, 1)[0] ?? ""
  const match = /\/game-account\/([^/]+)\/[^/]+\/(suite|mysekai|profile)\/?$/.exec(path)
  return match && isSekaiRegion(match[1]) ? match[2] as MissingUploadDataType : null
}

/**
 * True when the backend refused to read a granted account: the grant lapsed
 * after it was listed. It answers as if the account did not exist (404
 * "binding not found"); data never uploaded has another message, and a 403
 * on this read does not come from the grant check.
 */
export function isLapsedGrantError(error: unknown, ownership: "own" | "granted" | null | undefined): boolean {
  if (ownership !== "granted" || !isAxiosError<{ message?: unknown }>(error)) {
    return false
  }
  const message = error.response?.data?.message
  return error.response?.status === 404 && typeof message === "string" && /^binding not found\.?$/i.test(message.trim())
}
