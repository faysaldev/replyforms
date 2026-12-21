"use client"

import { EyeIcon, EyeOffIcon } from "lucide-react"
import { useId, useState, type ComponentProps, type ReactNode } from "react"
import { Controller, type Control, type FieldValues, type Path } from "react-hook-form"
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "@/components/ui/input-group"

type InputProps = Omit<ComponentProps<"input">, "name" | "value" | "defaultValue" | "onChange" | "onBlur" | "id">

interface TextFieldProps<T extends FieldValues> extends InputProps {
  control: Control<T>
  name: Path<T>
  label: ReactNode
  description?: ReactNode
  /** Rendered next to the label (e.g. "Forgot password?"). */
  labelAction?: ReactNode
}

/** react-hook-form + shadcn Field in one component; password inputs get a show/hide toggle. */
export function TextField<T extends FieldValues>({
  control,
  name,
  label,
  description,
  labelAction,
  type = "text",
  ...inputProps
}: TextFieldProps<T>) {
  const id = useId()
  const [revealed, setRevealed] = useState(false)

  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => {
        const shared = { ...field, ...inputProps, id, "aria-invalid": fieldState.invalid, value: field.value ?? "" }
        return (
          <Field data-invalid={fieldState.invalid}>
            <div className="flex items-center justify-between gap-2">
              <FieldLabel htmlFor={id}>{label}</FieldLabel>
              {labelAction}
            </div>
            {type === "password" ? (
              <InputGroup>
                <InputGroupInput {...shared} type={revealed ? "text" : "password"} />
                <InputGroupAddon align="inline-end">
                  <InputGroupButton
                    size="icon-xs"
                    onClick={() => setRevealed((v) => !v)}
                    aria-label={revealed ? "Hide password" : "Show password"}
                  >
                    {revealed ? <EyeOffIcon /> : <EyeIcon />}
                  </InputGroupButton>
                </InputGroupAddon>
              </InputGroup>
            ) : (
              <Input {...shared} type={type} />
            )}
            {description && !fieldState.invalid && <FieldDescription>{description}</FieldDescription>}
            <FieldError errors={[fieldState.error]} />
          </Field>
        )
      }}
    />
  )
}
