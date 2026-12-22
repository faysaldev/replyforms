"use client"

import { CheckIcon } from "lucide-react"
import { cn } from "@/lib/utils"
import { AssetImage } from "../assets"
import type { ControlProps } from "./types"

/** Native radios / checkboxes under the pictures, so arrow keys and screen readers just work. */
export function PictureChoiceControl({ field, id, value, onChange, onBlur, disabled, controlRef }: ControlProps) {
  const chosen = Array.isArray(value) ? (value as string[]) : []
  const pick = (optionId: string) => onChange?.(!field.multiple ? [optionId] : chosen.includes(optionId) ? chosen.filter((x) => x !== optionId) : [...chosen, optionId])
  return (
    <div
      ref={controlRef as React.Ref<HTMLDivElement>}
      id={id}
      tabIndex={-1}
      role={field.multiple ? "group" : "radiogroup"}
      aria-labelledby={`${id}-label`}
      className="grid grid-cols-2 gap-3 outline-none sm:grid-cols-3"
      onBlur={onBlur}
    >
      {(field.options ?? []).map((o) => {
        const on = chosen.includes(o.id)
        return (
          <label
            key={o.id}
            className={cn(
              "group relative cursor-pointer overflow-hidden rounded-xl border has-focus-visible:ring-2 has-focus-visible:ring-ring/50",
              on ? "border-primary ring-1 ring-primary" : "hover:border-foreground/30",
            )}
          >
            <input type={field.multiple ? "checkbox" : "radio"} name={id} className="sr-only" disabled={disabled} checked={on} onChange={() => pick(o.id)} />
            <AssetImage fileId={o.imageFileId} className="aspect-[4/3] w-full" />
            <span className="block px-3 py-2 text-sm break-words">{o.label || "Empty option"}</span>
            {on && (
              <span className="absolute end-2 top-2 flex size-5 items-center justify-center rounded-full bg-primary text-primary-foreground" aria-hidden>
                <CheckIcon className="size-3.5" />
              </span>
            )}
          </label>
        )
      })}
    </div>
  )
}
