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
import { SegmentedControl, ThemeControls, useWrongColours } from "@/features/themes/theme-controls"
import { useWorkspace } from "@/features/workspaces/context"
import { errorMessage } from "@/lib/api/errors"
import { workspacePath } from "@/lib/navigation"
import { useBuilderContext } from "../context"
import { useBuilder } from "../store"

const LAYOUTS: Record<FormTheme["layout"], string> = { classic: "Whole page", focus: "One question at a time" }
const CSS_EXAMPLE = ".rf-title { letter-spacing: -0.02em; }\n.rf-button { text-transform: uppercase; }"

/** Theme editor with a live preview of the current draft. On a published form a design can wait, and goes live on its own or with the next publish. */
export function DesignDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const { form, readOnly } = useBuilderContext()
  const { workspace, can } = useWorkspace()
  const def = useBuilder((s) => s.def)
  const save = useUpdateFormTheme(form.id)
  const saved = form.draftTheme ?? form.theme
  const [edited, setEdited] = useState<FormTheme | null>(null)
  /** Counts resets: they also clear what is typed but isn't a colour. */
  const [round, setRound] = useState(0)
  const draft = edited ?? saved
  const set = (patch: Partial<FormTheme>) => setEdited((d) => ({ ...(d ?? saved), ...patch }))
  const kit = workspace.brandKit
  const shown = useDeferredValue(effectiveTheme(draft, kit))

  const colours = useWrongColours()
  const same = (a: FormTheme, b: FormTheme) => JSON.stringify(a) === JSON.stringify(b)
  const dirty = !same(draft, saved) || colours.wrong
  const cssError = cssProblem(draft.customCss)
  const invalid = cssError !== null || colours.wrong
  const live = form.status === "PUBLISHED"
  const reset = () => {
    setEdited(null)
    setRound((n) => n + 1)
  }
  const submit = (body: Parameters<typeof save.mutate>[0], message?: string) =>
    save.mutate(body, {
      onSuccess: () => {
        reset()
        if (message) toast.success(message)
      },
      onError: (e) => toast.error(errorMessage(e)),
    })

  const { requestClose, prompt } = useUnsavedGuard(open && !readOnly && dirty, () => {
    reset()
    onOpenChange(false)
  })

  return (
    <>
      <Dialog open={open} onOpenChange={(o) => (o ? onOpenChange(true) : requestClose())}>
        <DialogContent className="flex h-[92svh] max-w-[calc(100%-1rem)] flex-col gap-0 p-0 sm:max-w-6xl">
          <DialogHeader className="border-b px-5 py-4">
            <DialogTitle>Design</DialogTitle>
            <DialogDescription>{live ? "Layout, colours, font and logo. Try things here: people see them once you publish the design. Questions, logic and responses are never touched." : "Layout, colours, font and logo."}</DialogDescription>
          </DialogHeader>
          <div className="grid min-h-0 flex-1 max-md:grid-rows-2 md:grid-cols-[320px_1fr]">
            <fieldset disabled={readOnly} className="flex min-w-0 flex-col gap-5 overflow-y-auto border-b p-5 md:border-r md:border-b-0">
              <SegmentedControl label="Layout" value={draft.layout} options={LAYOUTS} onChange={(layout) => set({ layout })} />

              <div className="flex items-start justify-between gap-3">
                <div>
                  <Label htmlFor="use-brand-kit">Use the brand kit</Label>
                  <p className="text-xs text-muted-foreground">
                    {kit ? "Colours, font, corners and logo follow your workspace." : "Save your colours, font and logo once for all forms."}{" "}
                    {can("ADMIN") ? (
                      <Link href={workspacePath(workspace.slug, "/settings?tab=brand")} className="underline underline-offset-4">
                        {kit ? "Edit" : "Set it up"}
                      </Link>
                    ) : (
                      !kit && "An admin can set it up."
                    )}
                  </p>
                </div>
                <Switch id="use-brand-kit" checked={draft.useBrandKit && kit !== null} disabled={!kit || readOnly} onCheckedChange={(useBrandKit) => set({ useBrandKit })} />
              </div>

              {!(draft.useBrandKit && kit) && <ThemeControls key={round} value={draft} onChange={set} workspaceId={form.workspaceId} onWrong={colours.onWrong} />}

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
            <div className="flex flex-wrap items-center justify-end gap-2 border-t px-5 py-3">
              <p className="mr-auto text-xs text-muted-foreground" role="status">
                {invalid ? (
                  <span className="text-destructive">{colours.wrong ? "Correct the colour to save the design." : "Correct the custom CSS to save the design."}</span>
                ) : (
                  live && form.draftTheme && !dirty && "Saved, not live yet: people still see the last published design."
                )}
              </p>
              {live && form.draftTheme && !dirty ? (
                <Button variant="ghost" disabled={save.isPending} onClick={() => submit({ theme: null, later: true })}>
                  Go back to the live design
                </Button>
              ) : (
                <Button variant="ghost" disabled={!dirty || save.isPending} onClick={reset}>
                  Reset
                </Button>
              )}
              {live && (
                <Button variant="outline" disabled={!dirty || invalid || save.isPending} onClick={() => submit({ theme: draft, later: true })}>
                  Save for later
                </Button>
              )}
              <Button
                disabled={invalid || save.isPending || (live ? same(draft, form.theme) && !form.draftTheme : !dirty)}
                onClick={() => submit({ theme: draft, later: false }, live ? "Design published. Your questions and logic stay as they were." : "Design saved")}
              >
                {save.isPending && <Spinner data-icon="inline-start" />}
                {live ? "Publish design" : "Save design"}
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
      {prompt}
    </>
  )
}
