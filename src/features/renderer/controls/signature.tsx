"use client"

import { useRef, useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { useI18n } from "@/features/i18n/context"
import { cn } from "@/lib/utils"
import { SIGNATURE_SIZE } from "../answer-schema"
import type { ControlProps } from "./types"

type Signature = { kind: "typed"; name: string } | { kind: "drawn"; strokes: number[][] }
const { width: W, height: H } = SIGNATURE_SIZE
/** Points closer than this add size, not detail. */
const MIN_STEP = 3
/** The server accepts 12,000 numbers; stopping a bit earlier keeps every signature valid. */
const MAX_NUMBERS = 11_000
const MAX_STROKE = 3_900
const MAX_STROKES = 200

const isSignature = (v: unknown): v is Signature => typeof v === "object" && v !== null && "kind" in v

/** Flat x,y lists → an SVG path. A single point becomes a dot. */
export const strokePath = (stroke: number[]) => {
  let d = `M${stroke[0]} ${stroke[1]}`
  if (stroke.length <= 2) return `${d}h0.1`
  for (let i = 2; i + 1 < stroke.length; i += 2) d += `L${stroke[i]} ${stroke[i + 1]}`
  return d
}

export function SignatureImage({ strokes, className, label }: { strokes: number[][]; className?: string; label?: string }) {
  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth={3}
      strokeLinecap="round"
      strokeLinejoin="round"
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      {strokes.map((s, i) => (
        <path key={i} d={strokePath(s)} />
      ))}
    </svg>
  )
}

export const SIGNATURE_FONT = "'Snell Roundhand', 'Segoe Script', 'Brush Script MT', cursive"

/** Draw with a mouse, finger or pen, or type a name (which also works from the keyboard). */
export function SignatureControl({ id, value, onChange, onBlur, disabled, invalid, controlRef }: ControlProps) {
  const { m } = useI18n()
  const current = isSignature(value) ? value : null
  const [mode, setMode] = useState<"drawn" | "typed">(current?.kind ?? "drawn")
  const strokes = current?.kind === "drawn" ? current.strokes : []
  const [live, setLive] = useState<number[] | null>(null)
  const drawing = useRef<number[] | null>(null)
  const pad = useRef<HTMLDivElement>(null)

  const point = (e: React.PointerEvent): [number, number] => {
    const box = pad.current!.getBoundingClientRect()
    const clamp = (n: number, max: number) => Math.round(Math.min(Math.max(n, 0), max))
    return [clamp(((e.clientX - box.left) / box.width) * W, W), clamp(((e.clientY - box.top) / box.height) * H, H)]
  }
  const used = strokes.reduce((n, s) => n + s.length, 0)
  const start = (e: React.PointerEvent) => {
    if (disabled || !e.isPrimary || e.button !== 0 || strokes.length >= MAX_STROKES || used >= MAX_NUMBERS) return
    e.currentTarget.setPointerCapture(e.pointerId)
    drawing.current = point(e)
    setLive(drawing.current)
  }
  const move = (e: React.PointerEvent) => {
    const stroke = drawing.current
    if (!stroke || !e.isPrimary || stroke.length >= MAX_STROKE || used + stroke.length >= MAX_NUMBERS) return
    const [x, y] = point(e)
    if (Math.hypot(x - stroke.at(-2)!, y - stroke.at(-1)!) < MIN_STEP) return
    drawing.current = [...stroke, x, y]
    setLive(drawing.current)
  }
  const end = () => {
    if (!drawing.current) return
    onChange?.({ kind: "drawn", strokes: [...strokes, drawing.current] })
    drawing.current = null
    setLive(null)
  }
  const switchTo = (next: "drawn" | "typed") => {
    if (next === mode) return
    setMode(next)
    onChange?.(undefined) // a signature is one or the other
  }
  const all = live ? [...strokes, live] : strokes

  return (
    <div className="flex flex-col gap-2" role="group" aria-labelledby={`${id}-label`}>
      <div className="flex w-fit rounded-lg border p-0.5" role="group">
        {(["drawn", "typed"] as const).map((k) => (
          <button
            key={k}
            type="button"
            disabled={disabled}
            aria-pressed={mode === k}
            onClick={() => switchTo(k)}
            className={cn("rounded-md px-3 py-1 text-sm", mode === k ? "bg-primary text-primary-foreground" : "hover:bg-muted")}
          >
            {k === "drawn" ? m.draw : m.type}
          </button>
        ))}
      </div>
      {mode === "drawn" ? (
        <div className={cn("relative overflow-hidden rounded-xl border bg-background", invalid && "border-destructive")}>
          <div
            ref={(el) => {
              pad.current = el
              if (typeof controlRef === "function") controlRef(el)
            }}
            id={id}
            role="img"
            aria-label={m.signHere}
            tabIndex={-1}
            onPointerDown={start}
            onPointerMove={move}
            onPointerUp={end}
            onPointerCancel={end}
            className="relative aspect-[3/1] w-full cursor-crosshair touch-none text-foreground outline-none select-none focus-visible:ring-2 focus-visible:ring-ring/50"
          >
            <span className="pointer-events-none absolute inset-x-[6%] bottom-[22%] border-b border-dashed" aria-hidden />
            {all.length === 0 && <span className="pointer-events-none absolute inset-0 flex items-center justify-center text-sm text-muted-foreground">{m.signHere}</span>}
            <SignatureImage strokes={all} className="pointer-events-none absolute inset-0 size-full" />
          </div>
          {all.length > 0 && !disabled && (
            <Button type="button" variant="ghost" size="sm" className="absolute end-1 top-1" onClick={() => onChange?.(undefined)}>
              {m.clear}
            </Button>
          )}
        </div>
      ) : (
        <>
          <Input
            ref={controlRef as React.Ref<HTMLInputElement>}
            id={id}
            disabled={disabled}
            aria-invalid={invalid || undefined}
            aria-label={m.yourName}
            placeholder={m.yourName}
            maxLength={120}
            autoComplete="name"
            value={current?.kind === "typed" ? current.name : ""}
            onChange={(e) => onChange?.(e.target.value ? { kind: "typed", name: e.target.value } : undefined)}
            onBlur={onBlur}
          />
          {current?.kind === "typed" && (
            <p className="truncate rounded-xl border bg-background px-4 py-3 text-3xl" style={{ fontFamily: SIGNATURE_FONT }} aria-hidden>
              {current.name}
            </p>
          )}
        </>
      )}
    </div>
  )
}
