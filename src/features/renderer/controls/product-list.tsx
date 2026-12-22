"use client"

import { MinusIcon, PlusIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { fill, useI18n } from "@/features/i18n/context"
import { money } from "@/features/logic/answer-text"
import { cn } from "@/lib/utils"
import { MAX_QUANTITY } from "../answer-schema"
import { AssetImage } from "../assets"
import type { ControlProps } from "./types"

/** Products with prices and quantities, and a running total. Taking payment is not part of it. */
export function ProductListControl({ field, id, value, onChange, onBlur, disabled, controlRef }: ControlProps) {
  const { m } = useI18n()
  const products = field.options ?? []
  const quantities = (typeof value === "object" && value !== null ? value : {}) as Record<string, number>
  const of = (productId: string) => quantities[productId] ?? 0
  const set = (productId: string, n: number) => {
    const next = { ...quantities, [productId]: Math.min(MAX_QUANTITY, Math.max(0, Math.trunc(n) || 0)) }
    if (!next[productId]) delete next[productId]
    onChange?.(next)
  }
  const total = products.reduce((sum, p) => sum + of(p.id) * (p.value ?? 0), 0)
  const pictures = products.some((p) => p.imageFileId)

  return (
    <div
      ref={controlRef as React.Ref<HTMLDivElement>}
      id={id}
      tabIndex={-1}
      role="group"
      aria-labelledby={`${id}-label`}
      className="flex flex-col gap-2 outline-none"
      onBlur={onBlur}
    >
      <ul className="flex flex-col gap-2">
        {products.map((p) => (
          <li key={p.id} className={cn("flex items-center gap-3 rounded-lg border p-2.5", of(p.id) > 0 && "border-primary bg-primary/5")}>
            {pictures && <AssetImage fileId={p.imageFileId} className="size-12 shrink-0 rounded-md" />}
            <div className="min-w-0 flex-1">
              <p className="break-words">{p.label || "Empty product"}</p>
              <p className="text-sm text-muted-foreground tabular-nums">{money(p.value ?? 0, field.currency)}</p>
            </div>
            <div className="flex items-center gap-1">
              <Button
                type="button"
                variant="outline"
                size="icon-sm"
                disabled={disabled || of(p.id) === 0}
                aria-label={fill(m.less, { item: p.label })}
                onClick={() => set(p.id, of(p.id) - 1)}
              >
                <MinusIcon />
              </Button>
              <input
                aria-label={p.label}
                inputMode="numeric"
                disabled={disabled}
                value={of(p.id)}
                onChange={(e) => set(p.id, Number(e.target.value.replace(/\D/g, "")))}
                onFocus={(e) => e.target.select()}
                className="w-9 rounded-md bg-transparent text-center tabular-nums outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
              />
              <Button
                type="button"
                variant="outline"
                size="icon-sm"
                disabled={disabled || of(p.id) >= MAX_QUANTITY}
                aria-label={fill(m.more, { item: p.label })}
                onClick={() => set(p.id, of(p.id) + 1)}
              >
                <PlusIcon />
              </Button>
            </div>
          </li>
        ))}
      </ul>
      <p className="flex justify-between px-1 font-medium" aria-live="polite">
        <span>{m.total}</span>
        <span className="tabular-nums">{money(total, field.currency)}</span>
      </p>
    </div>
  )
}
