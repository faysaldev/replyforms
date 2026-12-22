"use client"

import { CheckIcon, XIcon } from "lucide-react"
import { useId, useState } from "react"
import { SubmitButton } from "@/components/app/submit-button"
import { Field, FieldLabel } from "@/components/ui/field"
import { Textarea } from "@/components/ui/textarea"
import type { Decision } from "../api"

/** Approve or reject, with an optional comment. */
export function DecisionForm({ pending, onDecide }: { /** The answer being sent. */ pending: Decision | null; onDecide: (decision: Decision, comment: string) => void }) {
  const id = useId()
  const [comment, setComment] = useState("")
  const button = (decision: Decision) => ({ type: "button" as const, pending: pending === decision, disabled: pending !== null, onClick: () => onDecide(decision, comment.trim()) })
  return (
    <div className="flex flex-col gap-3">
      <Field>
        <FieldLabel htmlFor={id}>Comment (optional)</FieldLabel>
        <Textarea id={id} rows={2} maxLength={2000} value={comment} onChange={(e) => setComment(e.target.value)} />
      </Field>
      <div className="flex gap-2">
        <SubmitButton {...button("approved")}>
          <CheckIcon data-icon="inline-start" /> Approve
        </SubmitButton>
        <SubmitButton variant="outline" {...button("rejected")}>
          <XIcon data-icon="inline-start" /> Reject
        </SubmitButton>
      </div>
    </div>
  )
}
