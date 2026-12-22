import { TranslatedError } from "@/lib/translated-error"
import { translate } from "@/shared/i18n"

/**
 * Thrown by payload guards when a 200 response does not have the shape the
 * page renders (e.g. `{items: []}` where a dashboard was expected), so that the
 * page lands in its load-error state instead of crashing a render.
 */
export class UnexpectedPayloadError extends TranslatedError {
  readonly path: string

  constructor(path: string) {
    super(translate("core.errors.unexpectedPayload"))
    this.name = "UnexpectedPayloadError"
    this.path = path
  }
}

export function isUnexpectedPayloadError(error: unknown): error is UnexpectedPayloadError {
  return error instanceof UnexpectedPayloadError
}
