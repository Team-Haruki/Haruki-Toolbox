import type { UploadDataType } from "@/types"

export const UPLOAD_DATA_TYPES: readonly UploadDataType[] = ["suite", "mysekai"]

const UPLOAD_DATA_TYPE_SET = new Set<string>(UPLOAD_DATA_TYPES)

export function isUploadDataType(value: unknown): value is UploadDataType {
  return typeof value === "string" && UPLOAD_DATA_TYPE_SET.has(value)
}
