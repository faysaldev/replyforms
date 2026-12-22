"use client"

import { useQuery } from "@tanstack/react-query"
import { ImageIcon, Trash2Icon } from "lucide-react"
import { useRef, useState } from "react"
import { toast } from "sonner"
import { FormCredit } from "@/components/app/logo"
import { useUnsavedGuard } from "@/components/app/unsaved-guard"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Spinner } from "@/components/ui/spinner"
import { Switch } from "@/components/ui/switch"
import { uploadFormAsset, useUpdateFormTheme } from "@/features/forms/api"
import type { FormTheme } from "@/features/forms/types"
import { FormRenderer } from "@/features/renderer/form-renderer"
import { FONT_STACKS, PRESETS, RADIUS, luminance } from "@/features/themes/theme"
import { ThemedFormFrame } from "@/features/themes/themed-form-frame"
import { api, unwrap } from "@/lib/api/client"
import { errorMessage } from "@/lib/api/errors"
import { queryKeys } from "@/lib/query-keys"
import { cn } from "@/lib/utils"
import { useBuilderContext } from "../context"
import { useBuilder } from "../store"

function ColorField({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  const [text, setText] = useState(value)
  const [prev, setPrev] = useState(value)
  if (prev !== value) {
    setPrev(value)
    setText(value)
  }
  return (
    <div className="flex flex-col gap-1.5">
      <Label className="text-xs text-muted-foreground">{label}</Label>
      <div className="flex items-center gap-2">
        <input type="color" aria-label={`${label} picker`} value={value} onChange={(e) => onChange(e.target.value)} className="size-8 shrink-0 cursor-pointer rounded-md border bg-transparent p-0.5" />
        <Input
          aria-label={label}
          value={text}
          maxLength={7}
          className="h-8 font-mono text-xs"
          onChange={(e) => {
            setText(e.target.value)
            if (/^#[0-9a-fA-F]{6}$/.test(e.target.value)) onChange(e.target.value.toLowerCase())
          }}
        />
      </div>
    </div>
  )
}

/** Theme editor with a live preview of the current draft. Saved themes apply to the live form immediately. */
export function DesignDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const { form, readOnly } = useBuilderContext()
  const def = useBuilder((s) => s.def)
  const save = useUpdateFormTheme(form.id)
  const [draft, setDraft] = useState<FormTheme>(form.theme)
  const [localLogo, setLocalLogo] = useState<string | null>(null)
  const [uploading, setUploading] = useState(false)
  const fileInput = useRef<HTMLInputElement>(null)
  const set = (patch: Partial<FormTheme>) => setDraft((d) => ({ ...d, ...patch }))

  // The saved logo is private: fetch a short-lived link to show it here.
  const savedLogo = useQuery({
    queryKey: queryKeys.fileUrl(draft.logoFileId ?? ""),
    queryFn: async () => (await unwrap(api.GET("/files/{fileId}/url", { params: { path: { fileId: draft.logoFileId! } } }))).url,
    enabled: open && Boolean(draft.logoFileId) && !localLogo,
    staleTime: 240_000,
  })
  const logoUrl = draft.logoFileId ? (localLogo ?? savedLogo.data ?? null) : null

  const onFile = async (file: File | undefined) => {
    if (!file) return
    setUploading(true)
    try {
      const id = await uploadFormAsset(form.id, file)
      setLocalLogo(URL.createObjectURL(file))
      set({ logoFileId: id })
    } catch (e) {
      toast.error(errorMessage(e))
    } finally {
      setUploading(false)
    }
  }

  const dirty = JSON.stringify(draft) !== JSON.stringify(form.theme)
  const lowContrast = Math.abs(luminance(draft.primaryColor) - luminance(draft.cardColor)) < 0.08

  const { requestClose, prompt } = useUnsavedGuard(open && !readOnly && dirty, () => {
    setDraft(form.theme)
    setLocalLogo(null)
    onOpenChange(false)
  })

  return (
    <>
      <Dialog open={open} onOpenChange={(o) => (o ? onOpenChange(true) : requestClose())}>
        <DialogContent className="flex h-[92svh] max-w-[calc(100%-1rem)] flex-col gap-0 p-0 sm:max-w-6xl">
          <DialogHeader className="border-b px-5 py-4">
            <DialogTitle>Design</DialogTitle>
            <DialogDescription>Colours, font, corners and logo. Changes go live as soon as you save (no re-publish needed).</DialogDescription>
          </DialogHeader>
          <div className="grid min-h-0 flex-1 md:grid-cols-[320px_1fr]">
            <fieldset disabled={readOnly} className="flex flex-col gap-5 overflow-y-auto border-b p-5 md:border-r md:border-b-0">
              <div className="flex flex-col gap-2">
                <Label className="text-xs text-muted-foreground">Presets</Label>
                <div className="flex flex-wrap gap-2">
                  {PRESETS.map((p) => (
                    <button
                      key={p.name}
                      type="button"
                      onClick={() => set(p.theme)}
                      className="flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs hover:bg-muted"
                    >
                      <span className="size-3 rounded-full border" style={{ background: p.theme.primaryColor }} aria-hidden />
                      {p.name}
                    </button>
                  ))}
                </div>
              </div>
              <ColorField label="Buttons and accents" value={draft.primaryColor} onChange={(primaryColor) => set({ primaryColor })} />
              <ColorField label="Page background" value={draft.backgroundColor} onChange={(backgroundColor) => set({ backgroundColor })} />
              <ColorField label="Form background" value={draft.cardColor} onChange={(cardColor) => set({ cardColor })} />
              {lowContrast && <p className="-mt-3 text-xs text-amber-600">The accent colour is hard to see on the form background.</p>}

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="theme-font" className="text-xs text-muted-foreground">
                  Font
                </Label>
                <Select value={draft.fontFamily} onValueChange={(fontFamily) => set({ fontFamily: fontFamily as FormTheme["fontFamily"] })}>
                  <SelectTrigger id="theme-font" size="sm" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.entries(FONT_STACKS).map(([value, f]) => (
                      <SelectItem key={value} value={value}>
                        <span style={{ fontFamily: f.css }}>{f.label}</span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="flex flex-col gap-1.5">
                <Label className="text-xs text-muted-foreground">Corners</Label>
                <div className="grid grid-cols-4 gap-1 rounded-lg border p-0.5" role="radiogroup" aria-label="Corners">
                  {Object.entries(RADIUS).map(([value, r]) => (
                    <button
                      key={value}
                      type="button"
                      role="radio"
                      aria-checked={draft.radius === value}
                      onClick={() => set({ radius: value as FormTheme["radius"] })}
                      className={cn("rounded-md px-2 py-1 text-xs", draft.radius === value ? "bg-primary text-primary-foreground" : "hover:bg-muted")}
                    >
                      {r.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-col gap-1.5">
                <Label className="text-xs text-muted-foreground">Logo</Label>
                <div className="flex items-center gap-2">
                  <Button variant="outline" size="sm" disabled={uploading} onClick={() => fileInput.current?.click()}>
                    {uploading ? <Spinner data-icon="inline-start" /> : <ImageIcon data-icon="inline-start" />}
                    {draft.logoFileId ? "Replace" : "Upload"}
                  </Button>
                  {draft.logoFileId && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        set({ logoFileId: null })
                        setLocalLogo(null)
                      }}
                    >
                      <Trash2Icon data-icon="inline-start" /> Remove
                    </Button>
                  )}
                </div>
                <p className="text-xs text-muted-foreground">PNG, JPEG, WebP or GIF, up to 2 MB.</p>
                <input ref={fileInput} type="file" accept="image/png,image/jpeg,image/webp,image/gif" className="sr-only" tabIndex={-1} aria-hidden onChange={(e) => void onFile(e.target.files?.[0])} />
              </div>

              <div className="flex items-start justify-between gap-3">
                <div>
                  <Label htmlFor="hide-branding">Hide “Made with ReplyForms”</Label>
                  <p className="text-xs text-muted-foreground">Remove the badge under your form.</p>
                </div>
                <Switch id="hide-branding" checked={draft.hideBranding} onCheckedChange={(hideBranding) => set({ hideBranding })} />
              </div>
            </fieldset>

            <div className="min-h-0 overflow-y-auto" aria-label="Live preview">
              <ThemedFormFrame theme={draft} logoUrl={logoUrl} footer={draft.hideBranding ? null : <div className="mt-6"><FormCredit /></div>} className="min-h-full">
                <FormRenderer title={form.title} description={form.description} definition={def} submitLabel={form.settings.submitLabel} preview />
              </ThemedFormFrame>
            </div>
          </div>
          {!readOnly && (
            <div className="flex justify-end gap-2 border-t px-5 py-3">
              <Button variant="ghost" disabled={!dirty} onClick={() => setDraft(form.theme)}>
                Reset
              </Button>
              <Button
                disabled={!dirty || save.isPending || uploading}
                onClick={() =>
                  save.mutate(draft, {
                    onSuccess: () => toast.success("Design saved. It's live on your form."),
                    onError: (e) => toast.error(errorMessage(e)),
                  })
                }
              >
                {save.isPending && <Spinner data-icon="inline-start" />}
                Save design
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
      {prompt}
    </>
  )
}
