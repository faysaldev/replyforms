import type { Form, FormDefinition } from "@/features/forms/types"

export type StepId = "questions" | "logic" | "design" | "publish" | "share"
export interface FirstStep {
  id: StepId
  label: string
  optional: boolean
  done: boolean
}

const LAYOUT = new Set(["heading", "text_block", "divider", "hidden"])

/** What a new form still needs, worked out from the form itself rather than from clicks. */
export function firstSteps(def: FormDefinition, form: Pick<Form, "publishedVersion">, seen: { designed: boolean; shared: boolean }): FirstStep[] {
  return [
    { id: "questions", label: "Add questions", optional: false, done: Object.values(def.fields).some((f) => !LAYOUT.has(f.type)) },
    { id: "logic", label: "Set up logic", optional: true, done: def.logic.length + def.calculations.length + def.endings.length > 0 || def.quiz.enabled },
    { id: "design", label: "Choose a design", optional: true, done: seen.designed },
    { id: "publish", label: "Publish", optional: false, done: form.publishedVersion !== null },
    { id: "share", label: "Share the link", optional: false, done: seen.shared },
  ]
}

const DISMISSED = "ff:first-steps:dismissed"
export const sharedKey = (formId: string) => `ff:shared:${formId}`

export function readFlag(key: string): boolean {
  try {
    return localStorage.getItem(key) === "1"
  } catch {
    return false
  }
}
export function writeFlag(key: string) {
  try {
    localStorage.setItem(key, "1")
  } catch {
    /* private mode: the checklist just comes back next time */
  }
}
export const isDismissed = () => readFlag(DISMISSED)
export const dismiss = () => writeFlag(DISMISSED)
