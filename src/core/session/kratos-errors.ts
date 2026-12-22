/** A Kratos self-service endpoint answered with a non-2xx status. */
export class KratosRequestError extends Error {
  readonly operation: string
  readonly status: number
  /** Where a self-service flow that expired was heading, "" when Kratos did not say. */
  readonly returnTo: string

  constructor(operation: string, status: number, returnTo = "") {
    super(`kratos ${operation} request failed: ${status}`)
    this.name = "KratosRequestError"
    this.operation = operation
    this.status = status
    this.returnTo = returnTo
  }
}
