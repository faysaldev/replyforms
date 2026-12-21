"use client"

import { MonitorIcon, SmartphoneIcon } from "lucide-react"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { FormRenderer } from "@/features/renderer/form-renderer"
import { ThemedFormFrame } from "@/features/themes/themed-form-frame"
import { cn } from "@/lib/utils"
import { useBuilderContext } from "../context"
import { useBuilder } from "../store"

/** Shows the current (unsaved) draft exactly as respondents will see it. */
export function PreviewDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const { form } = useBuilderContext()
  const def = useBuilder((s) => s.def)
  const changeId = useBuilder((s) => s.changeId)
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
            <ThemedFormFrame theme={form.theme} className="min-h-full">
            {/* Remount on edits so the preview never shows stale answers for changed fields. */}
            <FormRenderer
              key={changeId}
              title={form.title}
              description={form.description}
              definition={def}
              submitLabel={form.settings.submitLabel}
              thankYou={{ title: form.settings.thankYouTitle, message: form.settings.thankYouMessage }}
              preview
            />
            </ThemedFormFrame>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
