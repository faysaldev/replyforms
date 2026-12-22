"use client"

import Link from "next/link"
import { useDeferredValue, useState } from "react"
import { toast } from "sonner"
import { useUnsavedGuard } from "@/components/app/unsaved-guard"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { Spinner } from "@/components/ui/spinner"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import { useUpdateFormTheme } from "@/features/forms/api"
import type { FormTheme } from "@/features/forms/types"
import { FormPreview } from "@/features/renderer/form-preview"
import { cssProblem } from "@/features/themes/custom-css"
import { effectiveTheme } from "@/features/themes/theme"
import { SegmentedControl, ThemeControls } from "@/features/themes/theme-controls"
import { useWorkspace } from "@/features/workspaces/context"
import { errorMessage } from "@/lib/api/errors"
import { workspacePath } from "@/lib/navigation"
import { useBuilderContext } from "../context"
import { useBuilder } from "../store"

const LAYOUTS: Record<FormTheme["layout"], string> = { classic: "Whole page", focus: "One question at a time" }
const CSS_EXAMPLE = ".rf-title { letter-spacing: -0.02em; }\n.rf-button { text-transform: uppercase; }"

/** Theme editor with a live preview of the current draft. Saved themes apply to the live form immediately. */
export function DesignDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const { form, readOnly } = useBuilderContext()
  const { workspace } = useWorkspace()
  const def = useBuilder((s) => s.def)
  const save = useUpdateFormTheme(form.id)
  const [draft, setDraft] = useState<FormTheme>(form.theme)
  const set = (patch: Partial<FormTheme>) => setDraft((d) => ({ ...d, ...patch }))
  const kit = workspace.brandKit
  const shown = useDeferredValue(effectiveTheme(draft, kit))

  const dirty = JSON.stringify(draft) !== JSON.stringify(form.theme)
  const cssError = cssProblem(draft.customCss)

  const { requestClose, prompt } = useUnsavedGuard(open && !readOnly && dirty, () => {
    setDraft(form.theme)
    onOpenChange(false)
  })

  return (
    <>
      <Dialog open={open} onOpenChange={(o) => (o ? onOpenChange(true) : requestClose())}>
        <DialogContent className="flex h-[92svh] max-w-[calc(100%-1rem)] flex-col gap-0 p-0 sm:max-w-6xl">
          <DialogHeader className="border-b px-5 py-4">
            <DialogTitle>Design</DialogTitle>
            <DialogDescription>Layout, colours, font and logo. Changes go live as soon as you save (no re-publish needed).</DialogDescription>
          </DialogHeader>
          <div className="grid min-h-0 flex-1 max-md:grid-rows-2 md:grid-cols-[320px_1fr]">
            <fieldset disabled={readOnly} className="flex min-w-0 flex-col gap-5 overflow-y-auto border-b p-5 md:border-r md:border-b-0">
              <SegmentedControl label="Layout" value={draft.layout} options={LAYOUTS} onChange={(layout) => set({ layout })} />

              <div className="flex items-start justify-between gap-3">
                <div>
                  <Label htmlFor="use-brand-kit">Use the brand kit</Label>
                  <p className="text-xs text-muted-foreground">
                    {kit ? "Colours, font, corners and logo follow your workspace." : "Save your colours, font and logo once for all forms."}{" "}
                    <Link href={workspacePath(workspace.slug, "/settings?tab=brand")} className="underline underline-offset-4">
                      {kit ? "Edit" : "Set it up"}
                    </Link>
                  </p>
                </div>
                <Switch id="use-brand-kit" checked={draft.useBrandKit && kit !== null} disabled={!kit || readOnly} onCheckedChange={(useBrandKit) => set({ useBrandKit })} />
              </div>

              {!(draft.useBrandKit && kit) && <ThemeControls value={draft} onChange={set} workspaceId={form.workspaceId} />}

              <details className="group border-t pt-4" open={draft.customCss !== "" || undefined}>
                <summary className="cursor-pointer text-sm font-medium">Custom CSS</summary>
                <div className="mt-3 flex flex-col gap-1.5">
                  <Textarea
                    aria-label="Custom CSS"
                    aria-invalid={cssError !== null || undefined}
                    rows={7}
                    maxLength={10_000}
                    spellCheck={false}
                    className="font-mono text-xs"
                    placeholder={CSS_EXAMPLE}
                    value={draft.customCss}
                    onChange={(e) => set({ customCss: e.target.value })}
                  />
                  {cssError && (
                    <p role="alert" className="text-xs text-destructive">
                      {cssError}
                    </p>
                  )}
                  <p className="text-xs text-muted-foreground">
                    Use <code>.rf-card</code>, <code>.rf-title</code>, <code>.rf-description</code>, <code>.rf-question</code>, <code>.rf-label</code>, <code>.rf-button</code> and{" "}
                    <code>.rf-logo</code>. It only affects this form.
                  </p>
                </div>
              </details>
            </fieldset>

            <div className="min-h-0 overflow-y-auto" aria-label="Live preview">
              {/* key: the other layout starts from its first step. */}
              <FormPreview key={shown.layout} form={form} definition={def} theme={shown} className="min-h-full" />
            </div>
          </div>
          {!readOnly && (
            <div className="flex justify-end gap-2 border-t px-5 py-3">
              <Button variant="ghost" disabled={!dirty} onClick={() => setDraft(form.theme)}>
                Reset
              </Button>
              <Button
                disabled={!dirty || save.isPending || cssError !== null}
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
