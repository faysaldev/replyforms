import type { components } from "@/lib/api/schema"

type S = components["schemas"]

export type Form = S["Form"]
export type FormSummary = S["FormSummary"]
export type FormStatus = Form["status"]
export type FormVersion = S["FormVersion"]
export type FormDefinition = S["FormDefinition"]
export type FormPage = S["FormPage"]
export type FormField = S["FormField"]
export type FieldType = FormField["type"]
export type FieldOption = S["FieldOption"]
export type FieldValidation = S["FieldValidation"]
export type LeadMapping = NonNullable<FormField["leadMapping"]>
export type LogicRule = S["LogicRule"]
export type LogicCondition = S["LogicCondition"]
export type LogicOp = LogicCondition["op"]
export type FormSettings = S["FormSettings"]
export type FormTheme = S["FormTheme"]

export const FORM_TYPES = ["Survey", "Lead form", "Registration", "Feedback", "Application", "Grant form", "Quiz", "Other"]

export const STATUS_LABEL: Record<FormStatus, string> = {
  DRAFT: "Draft",
  PUBLISHED: "Published",
  CLOSED: "Closed",
  ARCHIVED: "Archived",
}
