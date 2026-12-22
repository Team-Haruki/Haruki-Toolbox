/**
 * An error with a message written for people, in their language: `describeError`
 * shows it as it is. Every other error is for developers; people get the
 * caller's own text, with the error's as a detail at most.
 */
export class TranslatedError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options)
    this.name = "TranslatedError"
  }
}
