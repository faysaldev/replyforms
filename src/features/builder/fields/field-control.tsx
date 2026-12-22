"use client"

import { StarIcon, UploadIcon } from "lucide-react"
import type { ReactNode, Ref } from "react"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { InputGroup, InputGroupAddon, InputGroupInput, InputGroupText } from "@/components/ui/input-group"
import { Label } from "@/components/ui/label"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Separator } from "@/components/ui/separator"
import { Textarea } from "@/components/ui/textarea"
import type { FormField } from "@/features/forms/types"
import { fill, useI18n } from "@/features/i18n/context"
import { AddressControl } from "@/features/renderer/controls/address"
import { AppointmentControl } from "@/features/renderer/controls/appointment"
import { MatrixControl } from "@/features/renderer/controls/matrix"
import { PictureChoiceControl } from "@/features/renderer/controls/picture-choice"
import { ProductListControl } from "@/features/renderer/controls/product-list"
import { RankingControl } from "@/features/renderer/controls/ranking"
import { SignatureControl } from "@/features/renderer/controls/signature"
import type { ControlProps } from "@/features/renderer/controls/types"
import { FileUploadControl } from "@/features/renderer/file-upload-control"
import { useUploader, type FileItem } from "@/features/renderer/upload-context"
import { cn } from "@/lib/utils"

export function currencySymbol(code = "USD") {
  try {
    return new Intl.NumberFormat("en", { style: "currency", currency: code }).formatToParts(0).find((p) => p.type === "currency")?.value ?? code
  } catch {
    return code
  }
}

const asString = (v: unknown) => (typeof v === "string" ? v : "")
const asArray = (v: unknown) => (Array.isArray(v) ? (v as string[]) : [])
const toggle = (list: string[], id: string) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id])

/**
 * One control per field type. Shared by the builder canvas (disabled), the preview and
 * the public form, so all three always look identical.
 */
export function FieldControl(props: ControlProps): ReactNode {
  const { field, id, value, onChange, onBlur, disabled, invalid, controlRef } = props
  const { m } = useI18n()
  const common = { id, disabled, onBlur, "aria-invalid": invalid || undefined }
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- one ref shared by input, textarea and button controls
  const ref = controlRef as Ref<any>
  const text = (type: string, inputMode?: "numeric" | "decimal" | "tel" | "email" | "url") => (
    <Input {...common} ref={ref} type={type} inputMode={inputMode} placeholder={field.placeholder} value={asString(value)} onChange={(e) => onChange?.(e.target.value)} />
  )
  const v = field.validation ?? {}
  const options = field.options ?? []
  const uploader = useUploader()

  switch (field.type) {
    case "short_text":
      return text("text")
    case "email":
      return text("email", "email")
    case "url":
      return text("url", "url")
    case "phone":
      return text("tel", "tel")
    case "number":
      return text("text", "decimal")
    case "long_text":
      return <Textarea {...common} ref={ref} rows={4} placeholder={field.placeholder} value={asString(value)} onChange={(e) => onChange?.(e.target.value)} />
    case "currency":
      return (
        <InputGroup data-disabled={disabled}>
          <InputGroupAddon>
            <InputGroupText>{currencySymbol(field.currency)}</InputGroupText>
          </InputGroupAddon>
          <InputGroupInput {...common} ref={ref} inputMode="decimal" placeholder={field.placeholder ?? "0.00"} value={asString(value)} onChange={(e) => onChange?.(e.target.value)} />
          <InputGroupAddon align="inline-end">
            <InputGroupText>{field.currency ?? "USD"}</InputGroupText>
          </InputGroupAddon>
        </InputGroup>
      )
    case "date":
      return text("date")
    case "time":
      return text("time")

    case "single_choice":
      return (
        <RadioGroup {...common} aria-labelledby={`${id}-label`} value={asString(value)} onValueChange={(next) => onChange?.(next)} className="gap-2">
          {options.map((o) => (
            <Label key={o.id} className="flex cursor-pointer items-center gap-2.5 rounded-lg border px-3 py-2.5 font-normal has-data-[state=checked]:border-primary has-data-[state=checked]:bg-primary/5">
              <RadioGroupItem value={o.id} id={`${id}-${o.id}`} />
              {o.label || <span className="text-muted-foreground">Empty option</span>}
            </Label>
          ))}
        </RadioGroup>
      )
    case "multi_choice": {
      const selected = asArray(value)
      return (
        <div role="group" aria-labelledby={`${id}-label`} className="grid gap-2" id={id}>
          {options.map((o) => (
            <Label key={o.id} className="flex cursor-pointer items-center gap-2.5 rounded-lg border px-3 py-2.5 font-normal has-data-[state=checked]:border-primary has-data-[state=checked]:bg-primary/5">
              <Checkbox disabled={disabled} checked={selected.includes(o.id)} onCheckedChange={() => onChange?.(toggle(selected, o.id))} onBlur={onBlur} />
              {o.label || <span className="text-muted-foreground">Empty option</span>}
            </Label>
          ))}
        </div>
      )
    }
    case "multi_select": {
      const selected = asArray(value)
      return (
        <div role="group" aria-labelledby={`${id}-label`} className="flex flex-wrap gap-2" id={id}>
          {options.map((o) => {
            const on = selected.includes(o.id)
            return (
              <button
                key={o.id}
                type="button"
                disabled={disabled}
                aria-pressed={on}
                onClick={() => onChange?.(toggle(selected, o.id))}
                onBlur={onBlur}
                className={cn(
                  "rounded-full border px-3 py-1.5 text-sm transition-colors disabled:cursor-default",
                  on ? "border-primary bg-primary text-primary-foreground" : "hover:bg-muted",
                )}
              >
                {o.label || "Empty option"}
              </button>
            )
          })}
        </div>
      )
    }
    case "dropdown":
      return (
        <Select disabled={disabled} value={asString(value)} onValueChange={(next) => onChange?.(next)}>
          <SelectTrigger ref={ref} id={id} aria-invalid={invalid || undefined} className="w-full" onBlur={onBlur}>
            <SelectValue placeholder={field.placeholder || m.select} />
          </SelectTrigger>
          <SelectContent>
            {options
              .filter((o) => o.label.trim())
              .map((o) => (
                <SelectItem key={o.id} value={o.id}>
                  {o.label}
                </SelectItem>
              ))}
          </SelectContent>
        </Select>
      )

    case "rating": {
      const max = v.max ?? 5
      const current = typeof value === "number" ? value : 0
      return (
        <div role="radiogroup" id={id} aria-labelledby={`${id}-label`} className="flex gap-1" onBlur={onBlur}>
          {Array.from({ length: max }, (_, i) => i + 1).map((n) => (
            <button
              key={n}
              type="button"
              role="radio"
              aria-checked={current === n}
              aria-label={`${n} / ${max}`}
              disabled={disabled}
              onClick={() => onChange?.(n)}
              className="rounded-md p-1 text-muted-foreground/40 transition-colors hover:text-amber-400 disabled:cursor-default aria-checked:text-amber-400"
            >
              <StarIcon className={cn("size-7", n <= current && "fill-amber-400 text-amber-400")} />
            </button>
          ))}
        </div>
      )
    }
    case "nps":
    case "scale": {
      const min = field.type === "nps" ? 0 : (v.min ?? 1)
      const max = field.type === "nps" ? 10 : (v.max ?? 10)
      const steps = Array.from({ length: Math.max(0, max - min + 1) }, (_, i) => min + i)
      return (
        <div className="flex w-fit max-w-full flex-col gap-1.5">
          <div role="radiogroup" id={id} aria-labelledby={`${id}-label`} className="flex flex-wrap gap-1.5" onBlur={onBlur}>
            {steps.map((n) => (
              <button
                key={n}
                type="button"
                role="radio"
                aria-checked={value === n}
                disabled={disabled}
                onClick={() => onChange?.(n)}
                className="flex size-10 items-center justify-center rounded-lg border text-sm tabular-nums transition-colors hover:bg-muted disabled:cursor-default aria-checked:border-primary aria-checked:bg-primary aria-checked:text-primary-foreground"
              >
                {n}
              </button>
            ))}
          </div>
          {(field.minLabel || field.maxLabel) && (
            <p className="flex justify-between gap-4 text-xs text-muted-foreground">
              <span>{field.minLabel}</span>
              <span className="text-end">{field.maxLabel}</span>
            </p>
          )}
        </div>
      )
    }

    case "ranking":
      return <RankingControl {...props} />
    case "matrix":
      return <MatrixControl {...props} />
    case "appointment":
      return <AppointmentControl {...props} />
    case "address":
      return <AddressControl {...props} />
    case "picture_choice":
      return <PictureChoiceControl {...props} />
    case "product_list":
      return <ProductListControl {...props} />
    case "signature":
      return <SignatureControl {...props} />

    case "file_upload":
      if (uploader && !disabled) {
        return (
          <FileUploadControl
            field={field}
            id={id}
            value={Array.isArray(value) ? (value as FileItem[]) : []}
            onChange={(next) => onChange?.(next)}
            onBlur={onBlur}
            invalid={invalid}
            upload={uploader}
          />
        )
      }
      return (
        <div
          id={id}
          className={cn(
            "flex flex-col items-center gap-1.5 rounded-xl border border-dashed px-4 py-6 text-center",
            invalid && "border-destructive",
          )}
        >
          <UploadIcon className="size-5 text-muted-foreground" />
          <p className="text-sm font-medium">{m.upload}</p>
          <p className="text-xs text-muted-foreground">
            {fill(m.uploadLimit, { n: v.maxFiles ?? 1, mb: v.maxFileMB ?? 10 })}
            {v.allowedFileTypes?.length ? ` · ${v.allowedFileTypes.join(", ")}` : ""}
          </p>
        </div>
      )

    case "consent":
      return (
        <Label className="flex cursor-pointer items-start gap-2.5 font-normal">
          <Checkbox ref={ref} id={id} disabled={disabled} checked={value === true} onCheckedChange={(c) => onChange?.(c === true)} onBlur={onBlur} aria-invalid={invalid || undefined} className="mt-0.5" />
          <span>{field.label || "I agree"}</span>
        </Label>
      )

    case "hidden":
      return (
        <p className="rounded-lg bg-muted px-3 py-2 font-mono text-xs text-muted-foreground">
          ?{field.label || "param"}=… (filled from the link, not shown to respondents)
        </p>
      )

    case "heading":
    case "text_block":
    case "divider":
      return <FieldBlock field={field} />
  }
}

/** Layout blocks: content, no input. */
export function FieldBlock({ field }: { field: FormField }) {
  if (field.type === "heading") return <h2 className="text-xl font-semibold tracking-tight">{field.label || "Heading"}</h2>
  if (field.type === "divider") return <Separator />
  return <p className="whitespace-pre-line text-sm leading-relaxed text-muted-foreground">{field.description || "Empty text block"}</p>
}
