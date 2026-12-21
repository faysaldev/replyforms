"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { CircleAlertIcon, CircleCheckIcon } from "lucide-react"
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react"
import { Controller, useForm, type FieldValues } from "react-hook-form"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Progress } from "@/components/ui/progress"
import { Spinner } from "@/components/ui/spinner"
import { FieldBlock, FieldControl } from "@/features/builder/fields/field-control"
import type { FormDefinition, FormField } from "@/features/forms/types"
import { ApiError, errorMessage } from "@/lib/api/errors"
import { cn } from "@/lib/utils"
import { answersSchema, collectsAnswer, emptyAnswer, type Answers } from "./answer-schema"
import type { FileItem } from "./upload-context"

export interface ThankYou {
  title?: string | null
  message?: string | null
}

interface FormRendererProps {
  title: string
  description?: string | null
  definition: FormDefinition
  /** Preview: validates like the real form but saves nothing (file questions can't be answered). */
  preview?: boolean
  submitLabel?: string | null
  thankYou?: ThankYou
  /** Rendered above the submit button on the last page (honeypot, bot challenge). */
  beforeSubmit?: ReactNode
  /** Called when a question gets a (non-empty) answer: drives start / progress analytics. */
  onAnswer?: (fieldId: string) => void
  /** Return a thank-you override, or throw ApiError (422 issues are shown on their fields). */
  onSubmit?: (answers: Answers) => Promise<ThankYou | void> | ThankYou | void
}

/** Answers as the API expects them: files become their upload ids. */
export function toApiAnswers(definition: FormDefinition, values: Answers, hidden: Record<string, string> = {}): Answers {
  const out: Answers = { ...hidden }
  for (const [id, value] of Object.entries(values)) {
    out[id] = definition.fields[id]?.type === "file_upload" ? ((value as FileItem[] | undefined) ?? []).flatMap((f) => (f.uploadId ? [f.uploadId] : [])) : value
  }
  return out
}

/** What respondents see. Classic layout, one page at a time, validated per page. */
export function FormRenderer({ title, description, definition, preview = false, submitLabel, thankYou, beforeSubmit, onAnswer, onSubmit }: FormRendererProps) {
  const pages = useMemo(
    () => definition.pages.map((p) => p.fieldIds.map((id) => definition.fields[id]).filter((f): f is FormField => !!f && f.type !== "hidden")),
    [definition],
  )
  const allFields = useMemo(() => pages.flat(), [pages])
  const schema = useMemo(() => answersSchema(allFields, { filesOptional: preview }), [allFields, preview])
  const defaults = useMemo(() => Object.fromEntries(allFields.filter(collectsAnswer).map((f) => [f.id, emptyAnswer(f)])), [allFields])

  const form = useForm<FieldValues>({ resolver: zodResolver(schema), defaultValues: defaults, mode: "onTouched" })
  const [pageIndex, setPageIndex] = useState(0)
  const [done, setDone] = useState<ThankYou | null>(null)
  const [formError, setFormError] = useState<string | null>(null)
  const top = useRef<HTMLDivElement>(null)

  const answerRef = useRef(onAnswer)
  useEffect(() => {
    answerRef.current = onAnswer
  }, [onAnswer])
  // subscribe() observes value changes without re-rendering the form (unlike watch()).
  useEffect(
    () =>
      form.subscribe({
        formState: { values: true },
        callback: ({ values, name }) => {
          const v = name ? (values as Record<string, unknown>)[name] : undefined
          if (name && v !== undefined && v !== "" && v !== false && !(Array.isArray(v) && v.length === 0)) answerRef.current?.(name)
        },
      }),
    [form],
  )

  const page = pages[pageIndex] ?? []
  const isLast = pageIndex >= pages.length - 1

  const goTo = (index: number) => {
    setPageIndex(index)
    top.current?.scrollIntoView({ block: "start", behavior: "smooth" })
  }

  const next = async () => {
    const names = page.filter(collectsAnswer).map((f) => f.id)
    if (await form.trigger(names, { shouldFocus: true })) goTo(pageIndex + 1)
  }

  /** Server-side validation can still fail (e.g. an option removed since load): show it on the field. */
  const showServerErrors = (error: ApiError) => {
    const issues = error.fieldIssues.filter((i) => i.path.startsWith("answers."))
    if (issues.length === 0) return false
    let firstPage = pages.length
    for (const issue of issues) {
      const id = issue.path.split(".")[1]!
      form.setError(id, { type: "server", message: issue.message })
      firstPage = Math.min(firstPage, pages.findIndex((p) => p.some((f) => f.id === id)))
    }
    if (firstPage >= 0 && firstPage < pages.length) goTo(firstPage)
    return true
  }

  const submit = (event: React.FormEvent<HTMLFormElement>) =>
    form.handleSubmit(async (answers) => {
      setFormError(null)
      try {
        const result = await onSubmit?.(answers)
        setDone(result ?? thankYou ?? {})
      } catch (error) {
        if (error instanceof ApiError && showServerErrors(error)) return
        setFormError(errorMessage(error))
      }
    })(event)

  if (done) {
    return (
      <div className="flex flex-col items-center gap-3 py-16 text-center" role="status">
        <CircleCheckIcon className="size-10 text-emerald-600" />
        <h2 className="text-xl font-semibold">{done.title || "Thanks for your response!"}</h2>
        {done.message && <p className="max-w-md whitespace-pre-line text-muted-foreground">{done.message}</p>}
        {preview && <p className="text-sm text-muted-foreground">This was a preview, so nothing was saved.</p>}
        {preview && (
          <Button
            variant="outline"
            onClick={() => {
              form.reset(defaults)
              setPageIndex(0)
              setDone(null)
            }}
          >
            Start again
          </Button>
        )}
      </div>
    )
  }

  const submitting = form.formState.isSubmitting

  return (
    <form onSubmit={(e) => (isLast ? void submit(e) : (e.preventDefault(), void next()))} noValidate className="flex flex-col gap-8">
      <div ref={top} className="scroll-mt-6 space-y-2">
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        {description && <p className="whitespace-pre-line text-muted-foreground">{description}</p>}
        {pages.length > 1 && (
          <div className="flex items-center gap-3 pt-2">
            <Progress value={((pageIndex + 1) / pages.length) * 100} className="h-1.5" aria-label="Progress" />
            <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
              {pageIndex + 1} / {pages.length}
            </span>
          </div>
        )}
      </div>

      {page.length === 0 && <p className="text-sm text-muted-foreground">This page has no questions.</p>}

      {page.map((field) =>
        collectsAnswer(field) ? (
          <Controller
            key={field.id}
            control={form.control}
            name={field.id}
            render={({ field: rhf, fieldState }) => {
              const id = `answer-${field.id}`
              return (
                <div className="flex flex-col gap-2" data-invalid={fieldState.invalid || undefined}>
                  {field.type !== "consent" && (
                    <label id={`${id}-label`} htmlFor={id} className="font-medium">
                      {field.label}
                      {field.required && <span className="ml-0.5 text-destructive" aria-hidden>*</span>}
                    </label>
                  )}
                  {field.description && <p className="-mt-1 whitespace-pre-line text-sm text-muted-foreground">{field.description}</p>}
                  <FieldControl field={field} id={id} value={rhf.value} onChange={rhf.onChange} onBlur={rhf.onBlur} invalid={fieldState.invalid} controlRef={rhf.ref} />
                  {field.type === "file_upload" && preview && <p className="text-xs text-muted-foreground">Uploads work on the published form.</p>}
                  {fieldState.error?.message && (
                    <p role="alert" className="text-sm text-destructive">
                      {fieldState.error.message}
                    </p>
                  )}
                </div>
              )
            }}
          />
        ) : (
          <FieldBlock key={field.id} field={field} />
        ),
      )}

      {isLast && beforeSubmit}

      {formError && (
        <Alert variant="destructive">
          <CircleAlertIcon />
          <AlertDescription>{formError}</AlertDescription>
        </Alert>
      )}

      <div className={cn("flex gap-2", pageIndex > 0 ? "justify-between" : "justify-end")}>
        {pageIndex > 0 && (
          <Button type="button" variant="outline" onClick={() => goTo(pageIndex - 1)} disabled={submitting}>
            Back
          </Button>
        )}
        <Button type="submit" disabled={submitting} className="min-w-28">
          {submitting && <Spinner data-icon="inline-start" />}
          {isLast ? submitLabel || "Submit" : "Next"}
        </Button>
      </div>
    </form>
  )
}
