import type { components } from "./schema"

type ErrorBody = components["schemas"]["ErrorResponse"]["error"]
export type ErrorCode = ErrorBody["code"] | "NETWORK_ERROR"
export type FieldIssue = NonNullable<ErrorBody["details"]>[number]

/** Every failed API call is turned into one of these (see unwrap()). */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: ErrorCode,
    message: string,
    readonly details: FieldIssue[] = [],
    /** Seconds the server asked us to wait. */
    readonly retryAfter?: number,
  ) {
    super(message)
    this.name = "ApiError"
  }

  static from(body: unknown, status: number, retryAfter?: number): ApiError {
    const error = (body as { error?: ErrorBody } | undefined)?.error
    if (error) return new ApiError(status, error.code, error.message, error.details ?? [], retryAfter)
    return new ApiError(status, "INTERNAL_ERROR", "Something went wrong. Please try again.")
  }

  /** Errors that belong to a specific form field (422 from the zod validator). */
  get fieldIssues(): FieldIssue[] {
    return this.details.filter((d) => d.path && (d.location === undefined || d.location === "body"))
  }
}

export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.message
  return "Something went wrong. Please try again."
}
