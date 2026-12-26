import { isAxiosError, type AxiosError } from "axios"
import { asRecord, readOptionalString, readString } from "@/lib/record-utils"
import { translate } from "@/shared/i18n"
import { createLogger } from "@/lib/logger"
import { TranslatedError } from "@/lib/translated-error"
import { isAdminReauthCancelledError, isAdminReauthRequiredError } from "@/lib/admin-reauth"
import { resolveBackendMessage } from "@/lib/backend-messages"
import { formatWait, readRetryAfter } from "@/lib/retry-after"

export function getApiErrorMessage(payload: unknown): string | undefined {
    const record = asRecord(payload)
    if (!record) return undefined
    return (
        readOptionalString(record, ["message"]) ??
        readOptionalString(record, ["error_description", "errorDescription"]) ??
        readOptionalString(record, ["detail"]) ??
        readOptionalString(record, ["error"])
    )
}

/** Whether a request was refused with the backend message of this key in `backend-messages.ts`. */
export function isBackendMessage(err: unknown, key: string): boolean {
    return isAxiosError(err)
        && resolveBackendMessage(getApiErrorMessage(err.response?.data))?.key === `backendMessages.${key}`
}

export type TransportErrorKind = "network" | "timeout" | "rateLimited" | "tooLarge" | "serverUnavailable"

export interface TransportError {
    kind: TransportErrorKind
    status?: number
}

const TIMEOUT_CODES = new Set(["ECONNABORTED", "ETIMEDOUT"])
const FETCH_NETWORK_MESSAGE_RE = /failed to fetch|networkerror|network request failed|load failed/i

function classifyAxiosTransport(error: AxiosError): TransportError | null {
    const response = error.response
    if (!response) {
        if (error.code === "ERR_CANCELED") return null
        if (TIMEOUT_CODES.has(error.code ?? "") || /timeout/i.test(error.message)) {
            return { kind: "timeout" }
        }
        return { kind: "network" }
    }

    const status = response.status
    if (status === 429) {
        return { kind: "rateLimited", status }
    }
    if (status === 413) {
        return { kind: "tooLarge", status }
    }
    if (status >= 500) {
        return { kind: "serverUnavailable", status }
    }
    // A gateway or static error page instead of the backend's JSON envelope.
    if (status >= 400 && !asRecord(response.data)) {
        return { kind: "serverUnavailable", status }
    }
    return null
}

/**
 * Classifies failures that never carry a meaningful backend message: the
 * request did not reach the server, timed out, was rate limited or larger than
 * the server takes, or the server (or a proxy in front of it) answered with an
 * error page.
 */
export function classifyTransportError(err: unknown): TransportError | null {
    if (isAxiosError(err)) {
        return classifyAxiosTransport(err)
    }
    if (typeof DOMException !== "undefined" && err instanceof DOMException) {
        if (err.name === "TimeoutError") return { kind: "timeout" }
        if (err.name === "AbortError") return null
    }
    if (err instanceof TypeError && FETCH_NETWORK_MESSAGE_RE.test(err.message)) {
        return { kind: "network" }
    }
    return null
}

function translateTransportError(transport: TransportError, wait: string | null = null): string {
    if (wait && (transport.kind === "rateLimited" || transport.status === 503)) {
        return translate(transport.kind === "rateLimited" ? "core.errors.rateLimitedFor" : "core.errors.busyFor", { wait })
    }
    return translate(`core.errors.${transport.kind}`, { status: transport.status ?? "" })
}

const logger = createLogger("error")
const loggedErrors = new WeakSet<Error>()

/**
 * Turned into a short text, an error loses its stack; this keeps it in the
 * console. Once each: a page may describe the same error again.
 */
function logUnexpectedError(error: Error) {
    if (!loggedErrors.has(error)) {
        loggedErrors.add(error)
        logger.error("Unexpected error", error)
    }
}

/** A mistake in the app itself: its message says nothing to a reader. */
function isProgrammingError(error: Error): boolean {
    return error instanceof TypeError
        || error instanceof RangeError
        || error instanceof ReferenceError
        || error instanceof SyntaxError
}

export interface ErrorDescription {
    /** What happened and what to do next, in the user's language. */
    message: string
    /** The raw text when it could not be translated, for support; render it small. */
    detail?: string
}

const DETAIL_MAX_LENGTH = 240

function normalizeDetail(raw: string | undefined): string | undefined {
    const trimmed = raw?.trim() ?? ""
    if (!trimmed) return undefined
    return trimmed.length > DETAIL_MAX_LENGTH ? `${trimmed.slice(0, DETAIL_MAX_LENGTH - 1)}…` : trimmed
}

/**
 * Turns any thrown value into user-facing text. A `TranslatedError` speaks for
 * itself, known backend messages and transport failures are translated, and
 * anything else becomes the caller's fallback with the raw message kept as
 * `detail`. Neither axios' own messages ("Network Error", "Request failed with
 * status code 502") nor those of programming errors reach the user.
 */
export function describeError(err: unknown, fallback: string = translate("common.actionFailed")): ErrorDescription {
    if (isAdminReauthCancelledError(err) || isAdminReauthRequiredError(err)) {
        // A cancelled prompt is a no-op the toast helpers skip (`shouldReportError`);
        // this text only backs call sites that report every error themselves.
        return { message: translate("core.auth.reauthRequired") }
    }

    if (isAxiosError(err)) {
        const raw = getApiErrorMessage(err.response?.data)?.trim()
        const seconds = readRetryAfter(err)
        const wait = seconds === null ? null : formatWait(seconds)
        const transport = classifyAxiosTransport(err)
        // How long to wait says more than which limit was hit.
        if (wait && transport?.kind === "rateLimited") {
            return { message: translateTransportError(transport, wait) }
        }
        const mapped = resolveBackendMessage(raw)
        if (mapped) {
            return { message: translate(mapped.key, { ...mapped.params, wait }) }
        }
        if (transport) {
            return { message: translateTransportError(transport, wait), detail: normalizeDetail(raw) }
        }
        // A 403 with an unrecognised body still means "no permission"; its
        // text is kept as a detail only when it says more than that.
        if (err.response?.status === 403) {
            return { message: translate("core.errors.forbidden"), detail: normalizeDetail(raw) }
        }
        return { message: fallback, detail: normalizeDetail(raw) }
    }

    const transport = classifyTransportError(err)
    if (transport) {
        return { message: translateTransportError(transport) }
    }

    if (err instanceof Error) {
        const raw = err.message.trim()
        if (!raw) {
            return { message: fallback }
        }
        if (err instanceof TranslatedError) {
            return { message: raw }
        }
        const mapped = resolveBackendMessage(raw)
        if (mapped) {
            return { message: translate(mapped.key, mapped.params) }
        }
        logUnexpectedError(err)
        return isProgrammingError(err) ? { message: fallback } : { message: fallback, detail: normalizeDetail(raw) }
    }

    if (typeof err === "string" && err.trim()) {
        const mapped = resolveBackendMessage(err)
        return mapped ? { message: translate(mapped.key, mapped.params) } : { message: fallback, detail: normalizeDetail(err) }
    }

    return { message: fallback }
}

/**
 * `describeError` flattened to one string: the message, plus a "Details: …"
 * line when an untranslated backend message is available.
 */
export function extractErrorMessage(err: unknown, defaultMessage: string = translate("common.actionFailed")): string {
    const { message, detail } = describeError(err, defaultMessage)
    return detail ? `${message}\n${translate("core.errors.detail", { detail })}` : message
}

/**
 * The cause of a failure, for the line under a headline that already says what
 * failed: translated where that is possible, else the error's own words. Never
 * empty.
 */
export function describeErrorCause(err: unknown): string {
    const unknownCause = translate("core.errors.internal")
    const { message, detail } = describeError(err, unknownCause)
    return message === unknownCause && detail ? detail : message
}

/**
 * False for failures the user chose themselves, such as cancelling the admin
 * password prompt: nothing ran, so there is nothing to report. Error toasts and
 * inline error lines check this before showing anything.
 */
export function shouldReportError(error: unknown): boolean {
    return !isAdminReauthCancelledError(error)
}

/** The HTTP status of a failed API call, or null when the request never got a response. */
export function readApiErrorStatus(error: unknown): number | null {
    return isAxiosError(error) ? error.response?.status ?? null : null
}

/**
 * True when the backend answered 404: the record the page asked for does not
 * exist, which pages show as "not found" instead of a retryable load failure.
 */
export function isNotFoundError(error: unknown): boolean {
    return readApiErrorStatus(error) === 404
}

/** `updatedData.code` of a failed API call, or "" when it has none. */
export function readApiErrorCode(error: unknown): string {
    if (!isAxiosError(error)) {
        return ""
    }
    const body = asRecord(error.response?.data)
    const updatedData = body ? asRecord(body.updatedData) : null
    return updatedData ? readString(updatedData, ["code"]).trim() : ""
}
