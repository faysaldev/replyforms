"use client"

import { useCallback, useEffect, useId, useState } from "react"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { ImageUpload } from "@/features/forms/components/image-upload"
import type { BrandKit } from "@/features/forms/types"
import { cn } from "@/lib/utils"
import { FONT_STACKS, PRESETS, RADIUS, luminance } from "./theme"

/** "1a2b3c", "#1A2B3C" and "#abc" are all fine; null = not a colour (yet). */
export function readHex(text: string): string | null {
  const hex = /^#?([0-9a-f]{6}|[0-9a-f]{3})$/i.exec(text.trim())?.[1]?.toLowerCase()
  if (!hex) return null
  return `#${hex.length === 3 ? [...hex].map((c) => c + c).join("") : hex}`
}

type ReportWrong = (label: string, wrong: boolean) => void

/** Whether a colour is typed wrong right now: such a design can't be saved. Pass `onWrong` to <ThemeControls>. */
export function useWrongColours() {
  const [labels, setLabels] = useState<readonly string[]>([])
  const onWrong = useCallback<ReportWrong>((label, wrong) => setLabels((all) => (all.includes(label) === wrong ? all : wrong ? [...all, label] : all.filter((l) => l !== label))), [])
  return { wrong: labels.length > 0, onWrong }
}

function ColorField({ label, value, onChange, onWrong }: { label: string; value: string; onChange: (v: string) => void; onWrong?: ReportWrong }) {
  const [text, setText] = useState(value)
  const [prev, setPrev] = useState(value)
  if (prev !== value) {
    setPrev(value)
    // Keep what is being typed when it means the same colour.
    if (readHex(text) !== value) setText(value)
  }
  const errorId = useId()
  const wrong = readHex(text) === null
  useEffect(() => {
    onWrong?.(label, wrong)
    return () => onWrong?.(label, false)
  }, [onWrong, label, wrong])
  return (
    <div className="flex flex-col gap-1.5">
      <Label className="text-xs text-muted-foreground">{label}</Label>
      <div className="flex items-center gap-2">
        <input type="color" aria-label={`${label} picker`} value={value} onChange={(e) => onChange(e.target.value)} className="size-8 shrink-0 cursor-pointer rounded-md border bg-transparent p-0.5" />
        <Input
          aria-label={label}
          value={text}
          maxLength={9}
          spellCheck={false}
          aria-invalid={wrong || undefined}
          aria-describedby={wrong ? errorId : undefined}
          className="h-8 font-mono text-xs"
          onChange={(e) => {
            setText(e.target.value)
            const hex = readHex(e.target.value)
            // Three digits may be the start of six: they count once the field is left.
            if (hex && e.target.value.trim().length >= 6) onChange(hex)
          }}
          onBlur={() => {
            const hex = readHex(text)
            if (!hex) return
            setText(hex)
            if (hex !== value) onChange(hex)
          }}
        />
      </div>
      {wrong && (
        <p id={errorId} role="alert" className="text-xs text-destructive">
          This isn&apos;t a colour. Use six letters or digits, like #1a2b3c. Until then the preview shows {value}.
        </p>
      )}
    </div>
  )
}

export function SegmentedControl<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: Record<T, string>; onChange: (v: T) => void }) {
  const entries = Object.entries(options) as [T, string][]
  return (
    <div className="flex flex-col gap-1.5">
      <Label className="text-xs text-muted-foreground">{label}</Label>
      <div className="grid gap-1 rounded-lg border p-0.5" style={{ gridTemplateColumns: `repeat(${entries.length}, minmax(0, 1fr))` }} role="radiogroup" aria-label={label}>
        {entries.map(([v, text]) => (
          <button
            key={v}
            type="button"
            role="radio"
            aria-checked={value === v}
            onClick={() => onChange(v)}
            className={cn("rounded-md px-2 py-1 text-xs", value === v ? "bg-primary text-primary-foreground" : "hover:bg-muted")}
          >
            {text}
          </button>
        ))}
      </div>
    </div>
  )
}

const CORNERS = Object.fromEntries(Object.entries(RADIUS).map(([k, r]) => [k, r.label])) as Record<BrandKit["radius"], string>

/** Colours, font, corners, logo and badge: the part of a design a form and a brand kit share. */
export function ThemeControls({ value, onChange, workspaceId, onWrong }: { value: BrandKit; onChange: (patch: Partial<BrandKit>) => void; workspaceId: string; onWrong?: ReportWrong }) {
  const lowContrast = Math.abs(luminance(value.primaryColor) - luminance(value.cardColor)) < 0.08
  return (
    <>
      <div className="flex flex-col gap-2">
        <Label className="text-xs text-muted-foreground">Presets</Label>
        <div className="flex flex-wrap gap-2">
          {PRESETS.map((p) => (
            <button key={p.name} type="button" onClick={() => onChange(p.theme)} className="flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs hover:bg-muted">
              <span className="size-3 rounded-full border" style={{ background: p.theme.primaryColor }} aria-hidden />
              {p.name}
            </button>
          ))}
        </div>
      </div>
      <ColorField label="Buttons and accents" value={value.primaryColor} onChange={(primaryColor) => onChange({ primaryColor })} onWrong={onWrong} />
      <ColorField label="Page background" value={value.backgroundColor} onChange={(backgroundColor) => onChange({ backgroundColor })} onWrong={onWrong} />
      <ColorField label="Form background" value={value.cardColor} onChange={(cardColor) => onChange({ cardColor })} onWrong={onWrong} />
      {lowContrast && <p className="-mt-3 text-xs text-amber-600">The accent colour is hard to see on the form background.</p>}

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="theme-font" className="text-xs text-muted-foreground">
          Font
        </Label>
        <Select value={value.fontFamily} onValueChange={(fontFamily) => onChange({ fontFamily: fontFamily as BrandKit["fontFamily"] })}>
          <SelectTrigger id="theme-font" size="sm" className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {Object.entries(FONT_STACKS).map(([key, f]) => (
              <SelectItem key={key} value={key}>
                <span style={{ fontFamily: f.css }}>{f.label}</span>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <SegmentedControl label="Corners" value={value.radius} options={CORNERS} onChange={(radius) => onChange({ radius })} />

      <div className="flex flex-col gap-1.5">
        <Label className="text-xs text-muted-foreground">Logo</Label>
        <ImageUpload workspaceId={workspaceId} fileId={value.logoFileId} onChange={(logoFileId) => onChange({ logoFileId })} label="logo" previewClassName="h-12 w-auto max-w-40 self-start object-contain" />
      </div>

      <div className="flex items-start justify-between gap-3">
        <div>
          <Label htmlFor="hide-branding">Hide “Made with ReplyForms”</Label>
          <p className="text-xs text-muted-foreground">Remove the badge under your form.</p>
        </div>
        <Switch id="hide-branding" checked={value.hideBranding} onCheckedChange={(hideBranding) => onChange({ hideBranding })} />
      </div>
    </>
  )
}
