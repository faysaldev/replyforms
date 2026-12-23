"use client"

import { MonitorIcon, SmartphoneIcon } from "lucide-react"
import { useMemo, useState } from "react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { FormPreview } from "@/features/renderer/form-preview"
import { SlotsContext, type SlotSource } from "@/features/renderer/slots-context"
import { effectiveTheme } from "@/features/themes/theme"
import { useWorkspace } from "@/features/workspaces/context"
import { api, unwrap } from "@/lib/api/client"
import { cn } from "@/lib/utils"
import { useBuilderContext } from "../context"
import { useBuilder } from "../store"

/** Shows the current (unsaved) draft exactly as respondents will see it. */
export function PreviewDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const { form } = useBuilderContext()
  const { workspace } = useWorkspace()
  const def = useBuilder((s) => s.def)
  const changeId = useBuilder((s) => s.changeId)
  const slots = useMemo<SlotSource>(
    () => ({
      scope: `preview:${form.id}`,
      load: (field, from, to) =>
        unwrap(api.POST("/forms/{formId}/appointment-slots", { params: { path: { formId: form.id } }, body: { fieldId: field.id, config: field.appointment!, from, to } })),
    }),
    [form.id],
  )
  const [device, setDevice] = useState<"desktop" | "mobile">("desktop")

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex h-[92svh] max-w-[calc(100%-1rem)] flex-col gap-0 p-0 sm:max-w-5xl">
        <DialogHeader className="flex-row items-center justify-between gap-3 border-b px-4 py-3 pr-12">
          <div>
            <DialogTitle>Preview</DialogTitle>
            <DialogDescription className="text-xs">Answers you enter here are not saved.</DialogDescription>
          </div>
          <div className="flex rounded-lg border p-0.5" role="group" aria-label="Device">
            {(["desktop", "mobile"] as const).map((d) => (
              <Button key={d} variant={device === d ? "secondary" : "ghost"} size="icon-sm" aria-pressed={device === d} aria-label={`${d} preview`} onClick={() => setDevice(d)}>
                {d === "desktop" ? <MonitorIcon /> : <SmartphoneIcon />}
              </Button>
            ))}
          </div>
        </DialogHeader>
        <div className="min-h-0 flex-1 overflow-y-auto">
          <div className={cn("mx-auto transition-[max-width]", device === "desktop" ? "max-w-none" : "max-w-[420px]")}>
            {/* Remount on edits so the preview never shows stale answers for changed fields. */}
            <SlotsContext value={slots}>
              <FormPreview key={changeId} form={form} definition={def} theme={effectiveTheme(form.draftTheme ?? form.theme, workspace.brandKit)} className="min-h-full" />
            </SlotsContext>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
