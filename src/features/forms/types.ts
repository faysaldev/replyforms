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
export type FormVariable = S["FormVariable"]
export type Calculation = S["Calculation"]
export type FormEnding = S["FormEnding"]
export type AppointmentConfig = S["AppointmentConfig"]
export type FormSettings = S["FormSettings"]
export type FormTheme = S["FormTheme"]
export type BrandKit = S["BrandKit"]
export type Language = FormDefinition["languages"]["default"]

export const FORM_TYPES = ["Survey", "Lead form", "Registration", "Feedback", "Application", "Grant form", "Quiz", "Other"]

export const STATUS_LABEL: Record<FormStatus, string> = {
  DRAFT: "Draft",
  PUBLISHED: "Published",
  CLOSED: "Closed",
  ARCHIVED: "Archived",
}

/** Settings of a form nobody has configured, for previews of things that aren't forms yet. */
export const DEFAULT_SETTINGS: FormSettings = {
  notifyOnSubmit: false,
  savePartials: false,
  autoresponder: { enabled: false, subject: "", message: "", includeAnswers: false },
  access: { onePerPerson: false },
  verifyEmail: { enabled: false },
  allowResume: false,
  tracking: { askConsent: true },
  share: { imageFileId: null, noIndex: false },
  offline: { enabled: false },
  payment: { enabled: false, source: "fixed", currency: "USD", description: "" },
}
