import { z } from "zod"
import type { FormField } from "@/features/forms/types"
import { fill, type Messages } from "@/features/i18n/context"
import en from "@/features/i18n/messages/en"
import { isEmptyAnswer } from "@/features/logic/engine"

export type Answers = Record<string, unknown>

const PHONE = /^\+?[\d\s().-]{6,20}$/
const DATE = /^\d{4}-\d{2}-\d{2}$/
const TIME = /^\d{2}:\d{2}$/

const NO_ANSWER = new Set<FormField["type"]>(["heading", "text_block", "divider", "hidden"])
export const collectsAnswer = (field: FormField) => !NO_ANSWER.has(field.type)

/** "" is "not answered" for text inputs: required → error, optional → accepted. */
function textAnswer(field: FormField, m: Messages, format: z.ZodType<string, string>) {
  const trimmed = z.string().trim()
  return field.required ? trimmed.min(1, m.required).pipe(format) : trimmed.pipe(z.union([z.literal(""), format])).optional()
}

function numberFormat(field: FormField, m: Messages) {
  const { min, max } = field.validation ?? {}
  return z
    .string()
    .refine((s) => s !== "" && Number.isFinite(Number(s)), m.number)
    .refine((s) => min === undefined || Number(s) >= min, fill(m.min, { n: min ?? 0 }))
    .refine((s) => max === undefined || Number(s) <= max, fill(m.max, { n: max ?? 0 }))
}

function lengthFormat(field: FormField, m: Messages) {
  const { minLength, maxLength } = field.validation ?? {}
  let s = z.string()
  if (minLength) s = s.min(minLength, fill(m.minLength, { n: minLength }))
  if (maxLength) s = s.max(maxLength, fill(m.maxLength, { n: maxLength }))
  return s
}

/** zod schema for one answer, mirroring the builder's validation settings. Null = no answer collected. */
export interface SchemaOptions {
  /** Preview mode: files and some appointments can't be answered, so never block on them. */
  filesOptional?: boolean
  /** Error texts in the respondent's language. */
  messages?: Messages
}

/** Pen strokes are recorded on a canvas of this size (server: signatureAnswer). */
export const SIGNATURE_SIZE = { width: 600, height: 200 } as const
export const MAX_QUANTITY = 99
const ADDRESS_REQUIRED = ["line1", "city", "country"] as const
const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v)

/** An answer made of parts (matrix, address…): empty = not answered; otherwise it must pass `complete`. */
function partsAnswer(field: FormField, m: Messages, complete: (value: unknown) => boolean, message: string) {
  return z.unknown().superRefine((value, ctx) => {
    if (isEmptyAnswer(value)) {
      if (field.required) ctx.addIssue({ code: "custom", message: m.required })
    } else if (!complete(value)) ctx.addIssue({ code: "custom", message })
  })
}

export function answerSchema(field: FormField, options: SchemaOptions = {}): z.ZodType | null {
  const v = field.validation ?? {}
  const m = options.messages ?? en
  switch (field.type) {
    case "short_text":
    case "long_text":
      return textAnswer(field, m, lengthFormat(field, m))
    case "email":
      return textAnswer(field, m, z.email(m.email))
    case "url":
      return textAnswer(field, m, z.url({ message: m.url, protocol: /^https?$/ }))
    case "phone":
      return textAnswer(field, m, z.string().regex(PHONE, m.phone))
    case "number":
    case "currency":
      return textAnswer(field, m, numberFormat(field, m))
    case "date":
      return textAnswer(field, m, z.string().regex(DATE, m.date))
    case "time":
      return textAnswer(field, m, z.string().regex(TIME, m.time))
    case "single_choice":
    case "dropdown": {
      const ids = (field.options ?? []).map((o) => o.id)
      const choice = z.string().refine((s) => ids.includes(s), m.choose)
      return field.required ? z.string({ error: m.required }).min(1, m.required).pipe(choice) : z.union([z.literal(""), choice]).optional()
    }
    case "multi_choice":
    case "multi_select":
    case "picture_choice": {
      const min = Math.max(field.required ? 1 : 0, v.minSelections ?? 0)
      let list = z.array(z.string())
      if (min > 0) list = list.min(min, min === 1 ? m.required : fill(m.chooseMin, { n: min }))
      const max = field.type === "picture_choice" && !field.multiple ? 1 : v.maxSelections
      if (max) list = list.max(max, fill(m.chooseMax, { n: max }))
      return list
    }
    case "rating":
    case "scale":
    case "nps": {
      const n = z.number({ error: m.required }).int()
      return field.required ? n : n.optional()
    }
    case "consent":
      return field.required ? z.literal(true, { error: m.confirmTick }) : z.boolean().optional()
    case "file_upload": {
      if (options.filesOptional) return z.array(z.unknown()).optional() // preview: nothing is uploaded
      const max = v.maxFiles ?? 1
      let files = z
        .array(z.object({ status: z.string(), uploadId: z.string().optional() }))
        .refine((list) => list.every((f) => f.status !== "uploading"), m.uploading)
        .refine((list) => list.every((f) => f.status !== "error"), m.failedFiles)
        .refine((list) => list.length <= max, fill(m.maxFiles, { n: max }))
      if (field.required) files = files.refine((list) => list.length > 0, m.required)
      return files
    }
    case "ranking":
      return partsAnswer(field, m, (value) => Array.isArray(value) && value.length === (field.options ?? []).length, m.rankAll)
    case "matrix":
      return partsAnswer(field, m, (value) => !field.required || (isObject(value) && (field.rows ?? []).every((row) => !isEmptyAnswer(value[row.id]))), m.everyRow)
    case "address":
      return partsAnswer(field, m, (value) => isObject(value) && ADDRESS_REQUIRED.every((part) => String(value[part] ?? "").trim()), m.address)
    case "appointment":
      if (options.filesOptional) return z.unknown() // preview: Calendly and unsaved forms have no times to pick
      return partsAnswer(field, m, (value) => isObject(value) && Boolean(value.start ?? value.calendly), m.bookTime)
    case "product_list":
      return partsAnswer(field, m, isObject, m.required)
    case "signature":
      return z.unknown().superRefine((value, ctx) => {
        const signed = isObject(value) && (value.kind === "typed" ? String(value.name ?? "").trim() !== "" : !isEmptyAnswer(value.strokes))
        if (!signed && field.required) ctx.addIssue({ code: "custom", message: isObject(value) && value.kind === "typed" ? m.typeName : m.sign })
      })
    default:
      return null
  }
}

export function answersSchema(fields: FormField[], options: SchemaOptions = {}) {
  const shape: Record<string, z.ZodType> = {}
  for (const field of fields) {
    const schema = answerSchema(field, options)
    if (schema) shape[field.id] = schema
  }
  return z.object(shape)
}

const LISTS = new Set<FormField["type"]>(["multi_choice", "multi_select", "picture_choice", "file_upload"])
const UNSET = new Set<FormField["type"]>(["rating", "scale", "nps", "ranking", "matrix", "address", "product_list", "signature", "appointment"])

export function emptyAnswer(field: FormField): unknown {
  if (LISTS.has(field.type)) return []
  if (field.type === "consent") return false
  return UNSET.has(field.type) ? undefined : ""
}
