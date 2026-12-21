import { z } from "zod"
import type { FormField } from "@/features/forms/types"

export type Answers = Record<string, unknown>

const REQUIRED = "This question is required"
const PHONE = /^\+?[\d\s().-]{6,20}$/
const DATE = /^\d{4}-\d{2}-\d{2}$/
const TIME = /^\d{2}:\d{2}$/

const NO_ANSWER = new Set<FormField["type"]>(["heading", "text_block", "divider", "hidden"])
export const collectsAnswer = (field: FormField) => !NO_ANSWER.has(field.type)

/** "" is "not answered" for text inputs: required → error, optional → accepted. */
function textAnswer(field: FormField, format: z.ZodType<string, string>) {
  const trimmed = z.string().trim()
  return field.required ? trimmed.min(1, REQUIRED).pipe(format) : trimmed.pipe(z.union([z.literal(""), format])).optional()
}

function numberFormat(field: FormField) {
  const { min, max } = field.validation ?? {}
  return z
    .string()
    .refine((s) => s !== "" && Number.isFinite(Number(s)), "Enter a number")
    .refine((s) => min === undefined || Number(s) >= min, `Must be at least ${min}`)
    .refine((s) => max === undefined || Number(s) <= max, `Must be at most ${max}`)
}

function lengthFormat(field: FormField, base: z.ZodString = z.string()) {
  const { minLength, maxLength } = field.validation ?? {}
  let s = base
  if (minLength) s = s.min(minLength, `Use at least ${minLength} characters`)
  if (maxLength) s = s.max(maxLength, `Use at most ${maxLength} characters`)
  return s
}

/** zod schema for one answer, mirroring the builder's validation settings. Null = no answer collected. */
export interface SchemaOptions {
  /** Preview mode: file questions can't be answered, so never block on them. */
  filesOptional?: boolean
}

export function answerSchema(field: FormField, options: SchemaOptions = {}): z.ZodType | null {
  const v = field.validation ?? {}
  switch (field.type) {
    case "short_text":
    case "long_text":
      return textAnswer(field, lengthFormat(field))
    case "email":
      return textAnswer(field, z.email("Enter a valid email address"))
    case "url":
      return textAnswer(field, z.url({ message: "Enter a full link, e.g. https://example.com", protocol: /^https?$/ }))
    case "phone":
      return textAnswer(field, z.string().regex(PHONE, "Enter a valid phone number"))
    case "number":
    case "currency":
      return textAnswer(field, numberFormat(field))
    case "date":
      return textAnswer(field, z.string().regex(DATE, "Enter a valid date"))
    case "time":
      return textAnswer(field, z.string().regex(TIME, "Enter a valid time"))
    case "single_choice":
    case "dropdown": {
      const ids = (field.options ?? []).map((o) => o.id)
      const choice = z.string().refine((s) => ids.includes(s), "Choose one of the options")
      return field.required ? z.string({ error: REQUIRED }).min(1, REQUIRED).pipe(choice) : z.union([z.literal(""), choice]).optional()
    }
    case "multi_choice":
    case "multi_select": {
      const min = Math.max(field.required ? 1 : 0, v.minSelections ?? 0)
      let list = z.array(z.string())
      if (min > 0) list = list.min(min, min === 1 ? REQUIRED : `Choose at least ${min}`)
      if (v.maxSelections) list = list.max(v.maxSelections, `Choose at most ${v.maxSelections}`)
      return list
    }
    case "rating":
    case "scale": {
      const n = z.number({ error: REQUIRED }).int()
      return field.required ? n : n.optional()
    }
    case "consent":
      return field.required ? z.literal(true, { error: "Please confirm to continue" }) : z.boolean().optional()
    case "file_upload": {
      if (options.filesOptional) return z.array(z.unknown()).optional() // preview: nothing is uploaded
      const max = v.maxFiles ?? 1
      let files = z
        .array(z.object({ status: z.string(), uploadId: z.string().optional() }))
        .refine((list) => list.every((f) => f.status !== "uploading"), "Wait for your files to finish uploading")
        .refine((list) => list.every((f) => f.status !== "error"), "Remove the files that failed, then try again")
        .refine((list) => list.length <= max, `Upload at most ${max} file${max > 1 ? "s" : ""}`)
      if (field.required) files = files.refine((list) => list.length > 0, REQUIRED)
      return files
    }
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

export function emptyAnswer(field: FormField): unknown {
  if (field.type === "multi_choice" || field.type === "multi_select") return []
  if (field.type === "consent") return false
  if (field.type === "file_upload") return []
  if (field.type === "rating" || field.type === "scale") return undefined
  return ""
}
