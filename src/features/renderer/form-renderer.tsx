"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { CircleCheckIcon } from "lucide-react"
import { useMemo, useRef, useState } from "react"
import { Controller, useForm, type FieldValues } from "react-hook-form"
import { Button } from "@/components/ui/button"
import { Progress } from "@/components/ui/progress"
import { FieldBlock, FieldControl } from "@/features/builder/fields/field-control"
import type { FormDefinition, FormField } from "@/features/forms/types"
import { cn } from "@/lib/utils"
import { answersSchema, collectsAnswer, emptyAnswer, type Answers } from "./answer-schema"

interface FormRendererProps {
  title: string
  description?: string | null
  definition: FormDefinition
  /** Preview: validates like the real form but saves nothing. */
  preview?: boolean
  onSubmit?: (answers: Answers) => void | Promise<void>
}

/** What respondents see. Classic layout, one page at a time, validated per page. */
export function FormRenderer({ title, description, definition, preview = false, onSubmit }: FormRendererProps) {
  const pages = useMemo(
    () => definition.pages.map((p) => p.fieldIds.map((id) => definition.fields[id]).filter((f): f is FormField => !!f && f.type !== "hidden")),
    [definition],
  )
  const allFields = useMemo(() => pages.flat(), [pages])
  const schema = useMemo(() => answersSchema(allFields), [allFields])
  const defaults = useMemo(() => Object.fromEntries(allFields.filter(collectsAnswer).map((f) => [f.id, emptyAnswer(f)])), [allFields])

  const form = useForm<FieldValues>({ resolver: zodResolver(schema), defaultValues: defaults, mode: "onTouched" })
  const [pageIndex, setPageIndex] = useState(0)
  const [done, setDone] = useState(false)
  const top = useRef<HTMLDivElement>(null)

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

  const submit = form.handleSubmit(async (answers) => {
    await onSubmit?.(answers)
    setDone(true)
  })

  if (done) {
    return (
      <div className="flex flex-col items-center gap-3 py-16 text-center">
        <CircleCheckIcon className="size-10 text-emerald-600" />
        <h2 className="text-xl font-semibold">Thanks for your response!</h2>
        {preview && <p className="text-sm text-muted-foreground">This was a preview, so nothing was saved.</p>}
        {preview && (
          <Button
            variant="outline"
            onClick={() => {
              form.reset(defaults)
              setPageIndex(0)
              setDone(false)
            }}
          >
            Start again
          </Button>
        )}
      </div>
    )
  }

  return (
    <form onSubmit={isLast ? submit : (e) => (e.preventDefault(), void next())} noValidate className="flex flex-col gap-8">
      <div ref={top} className="space-y-2">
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

      {page.length === 0 && <p className="text-sm text-muted-foreground">This page has no questions yet.</p>}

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

      <div className={cn("flex gap-2", pageIndex > 0 ? "justify-between" : "justify-end")}>
        {pageIndex > 0 && (
          <Button type="button" variant="outline" onClick={() => goTo(pageIndex - 1)}>
            Back
          </Button>
        )}
        <Button type="submit" disabled={form.formState.isSubmitting}>
          {isLast ? "Submit" : "Next"}
        </Button>
      </div>
    </form>
  )
}
