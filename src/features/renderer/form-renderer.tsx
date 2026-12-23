"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { CircleAlertIcon } from "lucide-react"
import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react"
import { Controller, useForm, useWatch, type FieldValues, type Resolver } from "react-hook-form"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Progress } from "@/components/ui/progress"
import { Spinner } from "@/components/ui/spinner"
import { FieldBlock, FieldControl } from "@/features/builder/fields/field-control"
import type { FormDefinition, FormField } from "@/features/forms/types"
import { fill, useI18n } from "@/features/i18n/context"
import { computeLogic, isEmptyAnswer, nextPageIndex } from "@/features/logic/engine"
import { pipe } from "@/features/logic/piping"
import { ApiError, errorMessage } from "@/lib/api/errors"
import { scrollBehavior } from "@/lib/motion"
import { cn } from "@/lib/utils"
import { answersSchema, collectsAnswer, emptyAnswer, type Answers } from "./answer-schema"
import { answerLookup, pipeField } from "./lookup"
import { usePageTimer } from "./page-timer"
import { answeredShare, progressPercent } from "./progress"
import { questionSteps, stepIndex, stepKey, type Place } from "./steps"
import { ThankYouScreen, type ThankYou } from "./thank-you-screen"
import type { FileItem } from "./upload-context"

export type { ThankYou }

/** Thrown by onSubmit when the respondent backed out: nothing went wrong, so nothing is shown. */
export class SubmitCancelled extends Error {}

interface FormRendererProps {
  title: string
  description?: string | null
  /** In the respondent's language (see localizeDefinition). */
  definition: FormDefinition
  /** focus: one question at a time, on the same pages and logic. */
  layout?: "classic" | "focus"
  /** Preview: validates like the real form but saves nothing (file questions can't be answered). */
  preview?: boolean
  submitLabel?: string | null
  nextLabel?: string | null
  backLabel?: string | null
  thankYou?: ThankYou
  /** Rendered above the submit button on the last page (honeypot, bot challenge). */
  beforeSubmit?: ReactNode
  /** Rendered under the buttons on every page (save for later). */
  afterActions?: ReactNode
  /** Something in `beforeSubmit` is asking a question of its own. */
  hideActions?: boolean
  /** Values that exist outside the inputs (hidden fields from the URL): visible to logic. */
  extraAnswers?: Answers
  /** Values to start with (questions filled from the link). Restored answers win. */
  initialValues?: Answers
  /** Every value change (drafts, partial saves). */
  onValuesChange?: (values: Answers) => void
  /** Returns answers saved earlier, restored after mount (keeps SSR markup stable). */
  loadDraft?: () => Answers | null | Promise<Answers | null>
  /** Answers are currently kept in this browser: tells the respondent so. */
  draftSaved?: boolean
  /** "Start over" was confirmed. */
  onDiscardDraft?: () => void
  /** Called when a question gets a (non-empty) answer: drives start / progress analytics. */
  onAnswer?: (fieldId: string) => void
  /** A page was left for another one or by submitting, after this long on screen. */
  onPage?: (pageId: string, ms: number) => void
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

/** Made of several inputs: leaving one of them isn't finishing the question, so these wait for Next. */
const CHECKED_ON_NEXT = new Set<FormField["type"]>(["multi_choice", "multi_select", "picture_choice", "file_upload", "ranking", "matrix", "product_list", "signature", "appointment"])
/** One click answers these completely, so the one-question layout moves on by itself. */
const ONE_CLICK = new Set<FormField["type"]>(["single_choice", "rating", "scale", "nps"])
const FOCUSABLE = "input:not([tabindex='-1']), textarea, [role=combobox], [role=radio], button"

const never = () => () => {}
/** False in the server's HTML. A submit before React is ready would reload the page and lose the answers. */
const useReady = () => useSyncExternalStore(never, () => true, () => false)

/** What respondents see: a page (or one question) at a time, validated before moving on. */
export function FormRenderer({
  title,
  description,
  definition,
  layout = "classic",
  preview = false,
  submitLabel,
  nextLabel,
  backLabel,
  thankYou,
  beforeSubmit,
  afterActions,
  hideActions = false,
  extraAnswers,
  initialValues,
  onValuesChange,
  loadDraft,
  draftSaved = false,
  onDiscardDraft,
  onAnswer,
  onPage,
  onSubmit,
}: FormRendererProps) {
  const { m } = useI18n()
  const focused = layout === "focus"
  /** Questions per page, in order (hidden-type fields never render). */
  const pages = useMemo(
    () => definition.pages.map((p) => p.fieldIds.map((id) => definition.fields[id]).filter((f): f is FormField => !!f && f.type !== "hidden")),
    [definition],
  )
  const allFields = useMemo(() => pages.flat(), [pages])
  const defaults = useMemo(
    () => ({ ...Object.fromEntries(allFields.filter(collectsAnswer).map((f) => [f.id, emptyAnswer(f)])), ...initialValues }),
    // initialValues is read once, on mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [allFields],
  )

  /**
   * Validation follows the logic: only questions the respondent can currently see are
   * checked, and "required" comes from the field setting or a matching require rule.
   */
  const resolver = useCallback<Resolver<FieldValues>>(
    (values, context, options) => {
      const state = computeLogic(definition, { ...extraAnswers, ...values })
      const fields = allFields.filter((f) => state.visible.has(f.id)).map((f) => ({ ...f, required: state.required.has(f.id) }))
      return zodResolver(answersSchema(fields, { filesOptional: preview, messages: m }))(values, context, options as never)
    },
    [definition, allFields, extraAnswers, preview, m],
  )

  // Nothing is checked until Next or Submit, except what someone has actually typed (checkAnswer).
  const ready = useReady()
  const form = useForm<FieldValues>({ resolver, defaultValues: defaults, mode: "onSubmit" })

  /** After leaving a question: check what was typed, but don't nag about one left empty. */
  const checkAnswer = (field: FormField) => {
    if (CHECKED_ON_NEXT.has(field.type)) return
    if (!isEmptyAnswer(form.getValues(field.id))) void form.trigger(field.id)
  }
  /** Once a question shows an error, it updates as the answer is corrected. */
  const recheckAnswer = (field: FormField) => {
    if (isEmptyAnswer(form.getValues(field.id))) form.clearErrors(field.id)
    else void form.trigger(field.id)
  }
  // Errors already on screen follow a change of language.
  const language = useRef(m)
  useEffect(() => {
    if (language.current === m) return
    language.current = m
    const wrong = Object.keys(form.formState.errors)
    if (wrong.length) void form.trigger(wrong)
  }, [m, form])

  const values = useWatch({ control: form.control })
  const logic = useMemo(() => computeLogic(definition, { ...extraAnswers, ...values }), [definition, extraAnswers, values])
  const lookup = useMemo(() => answerLookup(title, definition, logic.effective, logic.variables), [title, definition, logic])

  /** Visited steps, so Back retraces jumps instead of walking every page. */
  const [history, setHistory] = useState<Place[]>([{ page: 0 }])
  const place = history.at(-1)!
  const pageIndex = place.page
  /** Which way the last page change went; null until there is one (the first page appears at once). */
  const [direction, setDirection] = useState<"forward" | "back" | null>(null)
  const [confirmReset, setConfirmReset] = useState(false)
  const [done, setDone] = useState<ThankYou | null>(null)
  const [formError, setFormError] = useState<string | null>(null)
  const top = useRef<HTMLDivElement>(null)
  const stepBox = useRef<HTMLDivElement>(null)

  const [restored, setRestored] = useState(false)
  const draftLoader = useRef(loadDraft)
  useEffect(() => {
    const load = draftLoader.current
    draftLoader.current = undefined // once: a change of language must not bring old answers back
    void Promise.resolve(load?.()).then((draft) => {
      if (!draft || Object.keys(draft).length === 0) return
      form.reset({ ...defaults, ...draft })
      setRestored(true)
    })
  }, [form, defaults])

  const valuesRef = useRef(onValuesChange)
  useEffect(() => {
    valuesRef.current = onValuesChange
  }, [onValuesChange])
  useEffect(() => valuesRef.current?.(values as Answers), [values])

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
          if (name && !isEmptyAnswer((values as Record<string, unknown>)[name])) answerRef.current?.(name)
        },
      }),
    [form],
  )

  /** The steps of a page as things stand: everything visible at once, or one question each. */
  const stepsOf = (index: number): FormField[][] => {
    const id = definition.pages[index]?.id
    const onPath = id !== undefined && logic.path.includes(id)
    const shown = (pages[index] ?? []).filter((f) => !onPath || logic.visible.has(f.id))
    return focused ? questionSteps(shown) : [shown]
  }
  const steps = stepsOf(pageIndex)
  const at = stepIndex(steps, place.question)
  const step = steps[at] ?? []
  const following = ((): Place | "end" => {
    if (at + 1 < steps.length) return { page: pageIndex, question: stepKey(steps[at + 1]!) }
    let page = nextPageIndex(definition, logic.scope, pageIndex)
    // One question at a time: a page with nothing to ask isn't a step.
    while (focused && page !== "end" && stepsOf(page).length === 0) page = nextPageIndex(definition, logic.scope, page)
    return page === "end" ? "end" : { page }
  })()
  const isLast = following === "end"
  // One question at a time, every question is a step. A whole page moves on as its questions are answered.
  const within = focused ? at / Math.max(1, steps.length) : answeredShare(step.filter(collectsAnswer), logic.required, (id) => !isEmptyAnswer((values as Answers)[id]))
  const progress = progressPercent(pageIndex + within, definition.pages.length, focused)
  const showProgress = definition.pages.length > 1 || (focused && (steps.length > 1 || history.length > 1))
  const isStart = history.length === 1
  // Pages are named by their place in the whole form, so skipping one never changes the total.
  const progressText = focused ? (progress > 0 ? `${progress}%` : null) : fill(m.pageOf, { n: pageIndex + 1, total: definition.pages.length })

  const scrollTop = () => top.current?.scrollIntoView({ block: "start", behavior: scrollBehavior() })
  const back = () => {
    setDirection("back")
    setHistory((h) => (h.length > 1 ? h.slice(0, -1) : h))
    scrollTop()
  }

  const next = async () => {
    const names = step.filter(collectsAnswer).map((f) => f.id)
    if (!(await form.trigger(names, { shouldFocus: true })) || following === "end") return
    setDirection("forward")
    setHistory((h) => [...h, following])
    scrollTop()
  }

  // One question at a time: the cursor is ready in the next question.
  const placeKey = `${pageIndex}:${place.question ?? ""}`
  useEffect(() => {
    if (focused && direction) stepBox.current?.querySelector<HTMLElement>(FOCUSABLE)?.focus({ preventScroll: true })
  }, [focused, direction, placeKey])

  usePageTimer(done ? null : (definition.pages[pageIndex]?.id ?? null), onPage)

  /** Only after a click or tap: with the keyboard, arrowing through options passes over the ones in between. */
  const byPointer = useRef(false)
  const nextRef = useRef(next)
  useEffect(() => {
    nextRef.current = next
  })
  const advance = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => () => clearTimeout(advance.current), [placeKey])
  const autoAdvance = (field: FormField) => {
    if (!focused || !ONE_CLICK.has(field.type) || !byPointer.current) return
    clearTimeout(advance.current)
    advance.current = setTimeout(() => void nextRef.current(), 350)
  }

  /** Jumps to the step that holds a question (server errors), keeping history sensible. */
  const goTo = (page: number, question: string) => {
    const target: Place = { page, question: focused ? question : undefined }
    const visited = history.findIndex((h) => h.page === page && (!focused || stepIndex(stepsOf(page), h.question) === stepIndex(stepsOf(page), question)))
    setDirection(page < pageIndex ? "back" : "forward")
    setHistory((h) => (visited >= 0 ? h.slice(0, visited + 1) : [...h, target]))
    scrollTop()
  }

  /** Server-side validation can still fail (e.g. an option removed since load): show it on the field. */
  const showServerErrors = (error: ApiError) => {
    const issues = error.fieldIssues.filter((i) => i.path.startsWith("answers."))
    if (issues.length === 0) return false
    const ids = issues.map((i) => i.path.split(".")[1]!)
    // Someone else was faster: the one refusal people meet in practice, so it is said in their language.
    const text = (id: string, message: string) => (definition.fields[id]?.type === "appointment" ? m.slotTaken : message)
    issues.forEach((issue, i) => form.setError(ids[i]!, { type: "server", message: text(ids[i]!, issue.message) }))
    const first = allFields.find((f) => ids.includes(f.id))
    if (!first) return false
    goTo(
      pages.findIndex((p) => p.includes(first)),
      first.id,
    )
    return true
  }

  const submit = (event: React.FormEvent<HTMLFormElement>) =>
    form.handleSubmit(async (answers) => {
      setFormError(null)
      try {
        // Only what the respondent was actually asked is sent (the server enforces the same).
        const state = computeLogic(definition, { ...extraAnswers, ...answers })
        const asked = Object.fromEntries(Object.entries(answers).filter(([id]) => state.visible.has(id)))
        const result = await onSubmit?.(asked)
        setDone(result ?? thankYou ?? {})
      } catch (error) {
        if (error instanceof SubmitCancelled || (error instanceof ApiError && showServerErrors(error))) return
        setFormError(error instanceof ApiError ? errorMessage(error) : m.genericError)
      }
    })(event)

  const restart = () => {
    form.reset(defaults)
    setHistory([{ page: 0 }])
    setDirection(null)
    setDone(null)
  }

  if (done) {
    return (
      <ThankYouScreen {...done}>
        {preview && done.redirectUrl && <p className="max-w-md text-sm break-all text-muted-foreground">Respondents then go to {done.redirectUrl}</p>}
        {preview && <p className="text-sm text-muted-foreground">This was a preview, so nothing was saved.</p>}
        {preview && (
          <Button variant="outline" onClick={restart}>
            Start again
          </Button>
        )}
      </ThankYouScreen>
    )
  }

  const submitting = form.formState.isSubmitting
  const startOver = () => {
    restart()
    setRestored(false)
    setConfirmReset(false)
    onDiscardDraft?.()
  }

  return (
    <form
      onSubmit={(e) => (isLast ? void submit(e) : (e.preventDefault(), void next()))}
      onPointerDown={() => {
        byPointer.current = true
      }}
      onKeyDown={() => {
        byPointer.current = false
      }}
      noValidate
      className={cn("flex flex-col gap-8", focused && "min-h-[min(60svh,32rem)]")}
    >
      <div ref={top} className="scroll-mt-6 space-y-2">
        {/* One question at a time: the title introduces the form, then makes room for the questions. */}
        <h1 className={cn("rf-title break-words", focused && !isStart ? "text-sm font-medium text-muted-foreground" : "text-2xl font-semibold tracking-tight")}>{pipe(title, lookup)}</h1>
        {description && (!focused || isStart) && <p className="rf-description break-words whitespace-pre-line text-muted-foreground">{pipe(description, lookup)}</p>}
        {showProgress && (
          <div className="flex items-center gap-3 pt-2">
            {/* A sliver from the start: an empty bar looks broken. */}
            <Progress value={Math.max(progress, 4)} className="h-1.5" aria-label={m.progress} aria-valuetext={progressText ?? `${progress}%`} />
            {progressText && <span className="shrink-0 text-xs text-muted-foreground tabular-nums">{progressText}</span>}
          </div>
        )}
      </div>

      {restored && (
        <p className="-mt-4 rounded-lg bg-muted px-3 py-2 text-sm text-muted-foreground" role="status">
          {m.restored}
        </p>
      )}

      <div
        key={placeKey}
        ref={stepBox}
        className={cn(
          "flex flex-col gap-8",
          focused && "flex-1 justify-center",
          direction && "motion-safe:animate-in motion-safe:duration-300 motion-safe:fade-in-0",
          direction === "forward" && "motion-safe:slide-in-from-right-4",
          direction === "back" && "motion-safe:slide-in-from-left-4",
        )}
      >
        {step.length === 0 && <p className="text-sm text-muted-foreground">{m.emptyPage}</p>}

        {step.map((original) => {
          const field = pipeField(original, lookup)
          return collectsAnswer(field) ? (
            <Controller
              key={field.id}
              control={form.control}
              name={field.id}
              render={({ field: rhf, fieldState }) => {
                const id = `answer-${field.id}`
                return (
                  <div className="rf-question flex flex-col gap-2" data-invalid={fieldState.invalid || undefined} data-type={field.type}>
                    {field.type !== "consent" && (
                      <label id={`${id}-label`} htmlFor={id} className={cn("rf-label font-medium break-words", focused && "text-xl")}>
                        <bdi>{field.label}</bdi>
                        {logic.required.has(field.id) && (
                          <span className="ms-0.5 text-destructive" aria-hidden>
                            *
                          </span>
                        )}
                      </label>
                    )}
                    {field.description && <p className="-mt-1 text-sm break-words whitespace-pre-line text-muted-foreground"><bdi>{field.description}</bdi></p>}
                    <FieldControl
                      field={field}
                      id={id}
                      value={rhf.value}
                      onChange={(value) => {
                        rhf.onChange(value)
                        if (fieldState.invalid) recheckAnswer(field)
                        autoAdvance(field)
                      }}
                      onBlur={() => {
                        rhf.onBlur()
                        checkAnswer(field)
                      }}
                      invalid={fieldState.invalid}
                      controlRef={rhf.ref}
                    />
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
          )
        })}
      </div>

      {isLast && beforeSubmit}

      {formError && (
        <Alert variant="destructive">
          <CircleAlertIcon />
          <AlertDescription>{formError}</AlertDescription>
        </Alert>
      )}

      {!hideActions && (
        <div className={cn("flex gap-2", history.length > 1 ? "justify-between" : "justify-end")}>
          {history.length > 1 && (
            <Button type="button" variant="outline" onClick={back} disabled={submitting}>
              {backLabel || m.back}
            </Button>
          )}
          <Button type="submit" disabled={submitting || !ready} className={cn("rf-button min-w-28", !ready && "disabled:opacity-100")}>
            {submitting && <Spinner data-icon="inline-start" />}
            {isLast ? submitLabel || m.submit : nextLabel || m.next}
          </Button>
        </div>
      )}

      {!hideActions && afterActions}

      {draftSaved && (
        <p className="-mt-3 flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
          {confirmReset ? (
            <>
              <span role="status">{m.clearAll}</span>
              <button type="button" className="py-1 font-medium text-destructive underline underline-offset-4" onClick={startOver}>
                {m.yesClear}
              </button>
              <button type="button" autoFocus className="py-1 font-medium text-foreground underline underline-offset-4" onClick={() => setConfirmReset(false)}>
                {m.keep}
              </button>
            </>
          ) : (
            <>
              <span>
                {m.savedHere}
                {allFields.some((f) => f.type === "file_upload") && ` ${m.exceptFiles}`}
              </span>
              <button type="button" className="py-1 font-medium text-foreground underline underline-offset-4" onClick={() => setConfirmReset(true)}>
                {m.startOver}
              </button>
            </>
          )}
        </p>
      )}
    </form>
  )
}
