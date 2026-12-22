import axios, { type AxiosInstance, type AxiosRequestConfig, type AxiosResponse } from "axios"
import type { APIResponse } from "@/types/response"
import { translate } from "@/shared/i18n"
import { withAdminReauthRetry } from "@/lib/admin-reauth"
import { readRetryAfter } from "@/lib/retry-after"
import { TranslatedError } from "@/lib/translated-error"
import { requestAdminReauth } from "@/core/http/admin-reauth"

declare module 'axios' {
    export interface AxiosRequestConfig {
        skipErrorToast?: boolean
        skipAuthRedirect?: boolean
        /** How often to send the request again after a transient failure; see `request()` for the default. */
        retry?: number
        /** Do not open the admin re-authentication prompt for this request. */
        skipAdminReauth?: boolean
    }

    export interface InternalAxiosRequestConfig {
        /** Set by `request()` for its own bookkeeping: the response interceptor stays quiet while a retry follows. */
        retryAttempt?: number
        retryMax?: number
    }
}

export const apiClient: AxiosInstance = axios.create({
    timeout: 60000,
    withCredentials: true,
    headers: {
        "Content-Type": "application/json",
    },
})

function isIdempotentMethod(method?: string): boolean {
    const normalizedMethod = (method ?? "GET").toUpperCase()
    return normalizedMethod === "GET" || normalizedMethod === "HEAD" || normalizedMethod === "OPTIONS"
}

/** A failure that sending the same request again may cure. */
function isTransientRequestError(error: unknown): boolean {
    if (!axios.isAxiosError(error)) {
        return false
    }

    const status = error.response?.status
    if (typeof status === "number" && status >= 500) {
        return true
    }

    return error.code === "ECONNABORTED" || error.code === "ERR_NETWORK"
}

/** The longest wait a caller sits through; a longer one is for the person to decide. */
const MAX_RETRY_WAIT_SECONDS = 2

/**
 * The pause before `request()` sends a failed request again, or null when it
 * does not. A refusal that names its wait is never repeated earlier.
 */
export function transientRetryDelayMs(error: unknown, retriesDone: number, maxRetries: number): number | null {
    if (retriesDone >= maxRetries || !isTransientRequestError(error)) {
        return null
    }
    const wait = readRetryAfter(error)
    if (wait === null) {
        return 150 * 2 ** retriesDone
    }
    return wait <= MAX_RETRY_WAIT_SECONDS ? wait * 1000 : null
}

export async function request<T = unknown>(
    url: string,
    options: AxiosRequestConfig = {}
): Promise<T> {
    const response = await requestWithResponse<T>(url, options)
    return response.data
}

export async function requestWithResponse<T = unknown>(
    url: string,
    options: AxiosRequestConfig = {}
): Promise<AxiosResponse<T>> {
    const { retry, ...axiosOptions } = options
    const requestOptions: AxiosRequestConfig = {
        ...axiosOptions,
        // Most feature modules provide local error toasts. Default to local handling
        // to avoid duplicate toasts from both interceptor and page-level catches.
        skipErrorToast: axiosOptions.skipErrorToast ?? true,
    }
    const method = (requestOptions.method ?? "GET").toUpperCase()
    const maxRetries = retry ?? (isIdempotentMethod(method) ? 1 : 0)
    const send = () => sendWithTransientRetry<T>(url, requestOptions, maxRetries)
    if (requestOptions.skipAdminReauth) {
        return await send()
    }
    // Admin routes behind a recent-reauth check: ask for the password, then
    // resend once. The guarded handler never ran, so resending a PUT/POST is safe.
    return await withAdminReauthRetry(send, requestAdminReauth)
}

async function sendWithTransientRetry<T>(
    url: string,
    requestOptions: AxiosRequestConfig,
    maxRetries: number
): Promise<AxiosResponse<T>> {
    let attempt = 0

    while (true) {
        try {
            // The url and the retry count are this function's own: a caller's options must not replace them.
            const config = { ...requestOptions, url, retryAttempt: attempt, retryMax: maxRetries }
            return await apiClient.request<T>(config)
        } catch (error) {
            const delayMs = transientRetryDelayMs(error, attempt, maxRetries)
            if (delayMs === null) {
                throw error
            }

            attempt += 1
            await new Promise((resolve) => setTimeout(resolve, delayMs))
        }
    }
}

/**
 * `response.updatedData`, or a translated "incomplete response" error naming
 * `context`. Pass the context as a thunk when its string lives in a lazily
 * loaded bundle: it is then only resolved on failure, so a background call
 * made before that bundle loads neither warns nor renders a raw key.
 */
export function unwrapUpdatedData<T>(
    response: APIResponse<T>,
    context: string | (() => string) = () => translate("common.apiResponse")
): T {
    if (response.updatedData == null) {
        throw new TranslatedError(translate("common.missingUpdatedData", { context: typeof context === "function" ? context() : context }))
    }
    return response.updatedData
}

export function readUpdatedItems<T>(
    updatedData: { items?: T[] } | T[] | null | undefined
): T[] {
    if (Array.isArray(updatedData)) {
        return updatedData
    }

    const items = updatedData?.items
    return Array.isArray(items) ? items : []
}

export function readUpdatedTotal(
    updatedData: { total?: number } | null | undefined
): number {
    return typeof updatedData?.total === "number" ? updatedData.total : 0
}
