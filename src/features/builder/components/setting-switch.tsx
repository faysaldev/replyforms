"use client"

import { useId } from "react"
import { Controller, type Control, type FieldValues, type Path } from "react-hook-form"
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import type { FormDefinition } from "@/features/forms/types"
import { fieldTitle } from "../fields/registry"
import { orderedFields } from "../lib/definition"

interface Props<T extends FieldValues> {
  control: Control<T>
  name: Path<T>
  label: string
  disabled?: boolean
}

/** On / off setting with an explanation. */
export function SettingSwitch<T extends FieldValues>({ control, name, label, description, disabled }: Props<T> & { description: string }) {
  const id = useId() // several forms on one page can have a setting of the same name
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <Field orientation="horizontal" data-invalid={fieldState.invalid || undefined} className="items-start justify-between">
          <div>
            <FieldLabel htmlFor={id}>{label}</FieldLabel>
            <FieldDescription>{description}</FieldDescription>
            {fieldState.error && <FieldError>{fieldState.error.message}</FieldError>}
          </div>
          <Switch id={id} checked={field.value} onCheckedChange={field.onChange} disabled={disabled} />
        </Field>
      )}
    />
  )
}

/** Picks one of the form's Email questions. */
export function EmailQuestionSelect<T extends FieldValues>({ control, name, label, def, disabled }: Props<T> & { def: FormDefinition }) {
  const id = useId() // several forms on one page can have a setting of the same name
  const questions = orderedFields(def).filter((f) => f.type === "email")
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <Field data-invalid={fieldState.invalid || undefined}>
          <FieldLabel htmlFor={id}>{label}</FieldLabel>
          {questions.length ? (
            <Select value={field.value} onValueChange={field.onChange} disabled={disabled}>
              <SelectTrigger id={id} className="w-full" aria-invalid={fieldState.invalid || undefined}>
                <SelectValue placeholder="Choose an Email question" />
              </SelectTrigger>
              <SelectContent>
                {questions.map((f) => (
                  <SelectItem key={f.id} value={f.id}>
                    {fieldTitle(f, def)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : (
            <FieldDescription>Add an Email question to your form to use this.</FieldDescription>
          )}
          {fieldState.error && <FieldError>{fieldState.error.message}</FieldError>}
        </Field>
      )}
    />
  )
}
