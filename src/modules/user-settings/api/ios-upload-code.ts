import { request, unwrapUpdatedData } from "@/core/http/call-api"
import { encodePathSegment } from "@/core/http/url"
import type { APIResponse } from "@/types/response"

export async function generateIOSUploadCode(userId: string): Promise<string> {
    const response = await request<APIResponse<string>>(
        `/api/user/${encodePathSegment(userId)}/ios/generate-upload-code`,
        { method: "POST" }
    )
    return unwrapUpdatedData(response)
}
