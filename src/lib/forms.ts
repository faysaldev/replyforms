import type { FieldValues, Path, UseFormSetError } from "react-hook-form"
import { toast } from "sonner"
import { ApiError, errorMessage } from "./api/errors"

/**
 * Puts server-side validation errors on the matching form fields; anything
 * that is not about a field becomes a toast.
 */
export function handleFormError<T extends FieldValues>(error: unknown, setError: UseFormSetError<T>, fields: readonly Path<T>[]) {
  if (error instanceof ApiError) {
    const issues = error.fieldIssues.filter((i) => fields.includes(i.path as Path<T>))
    for (const issue of issues) setError(issue.path as Path<T>, { type: "server", message: issue.message })
    if (issues.length > 0) return
  }
  toast.error(errorMessage(error))
}
