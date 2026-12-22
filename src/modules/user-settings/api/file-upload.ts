import { TranslatedError } from "@/lib/translated-error"
import { useUserStore } from "@/shared/stores/user"
import { request } from "@/core/http/call-api"
import { encodePathSegment } from "@/core/http/url"
import { translate } from "@/shared/i18n"
import type { APIResponse, SekaiRegion, UploadDataType } from "@/types"

/** An upload is given up when nothing was sent for this long, however long the whole file takes. */
export const UPLOAD_STALL_MS = 30_000
/** After the last byte the server still checks and stores the file. */
export const UPLOAD_ANSWER_MS = 60_000

export async function uploadManualData(
    server: SekaiRegion,
    gameUserId: string,
    dataType: UploadDataType,
    file: Blob,
    onProgress?: (progress: number) => void,
): Promise<APIResponse<null>> {
    const userStore = useUserStore()
    if (!userStore.userId) {
        throw new TranslatedError(translate("userSettings.common.missingUserDescription"))
    }

    const url = `/api/manual/${encodePathSegment(server)}/${encodePathSegment(gameUserId)}/${encodePathSegment(dataType)}/upload`
    const stalled = new AbortController()
    let timer: ReturnType<typeof setTimeout> | undefined
    const giveUpAfter = (ms: number) => {
        clearTimeout(timer)
        timer = setTimeout(() => stalled.abort(), ms)
    }

    giveUpAfter(UPLOAD_STALL_MS)
    try {
        return await request<APIResponse<null>>(url, {
            method: "POST",
            data: file,
            headers: { "Content-Type": "application/octet-stream" },
            // The client's own timeout covers the whole transfer and would cut off a slow but working one.
            timeout: 0,
            signal: stalled.signal,
            onUploadProgress: ({ loaded, total }) => {
                giveUpAfter(total && loaded >= total ? UPLOAD_ANSWER_MS : UPLOAD_STALL_MS)
                if (total) onProgress?.(Math.round((loaded * 100) / total))
            },
        })
    } catch (error) {
        throw stalled.signal.aborted ? new DOMException("upload stalled", "TimeoutError") : error
    } finally {
        clearTimeout(timer)
    }
}
