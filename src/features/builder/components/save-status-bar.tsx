"use client"

import { CheckIcon, CircleAlertIcon, EyeIcon, PlusIcon, Redo2Icon, Undo2Icon } from "lucide-react"
import { useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Kbd } from "@/components/ui/kbd"
import { Spinner } from "@/components/ui/spinner"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { api, unwrap } from "@/lib/api/client"
import { errorMessage } from "@/lib/api/errors"
import { queryKeys } from "@/lib/query-keys"
import { cn } from "@/lib/utils"
import { useBuilderContext } from "../context"
import { isDirty, useBuilder, useBuilderStoreApi } from "../store"

function useConflictActions() {
  const store = useBuilderStoreApi()
  const qc = useQueryClient()
  const { form, flush } = useBuilderContext()
  const latest = async () => (await unwrap(api.GET("/forms/{formId}", { params: { path: { formId: form.id } } }))).form

  return {
    /** Throw away local edits and load what's on the server. */
    loadLatest: async () => {
      try {
        const fresh = await latest()
        qc.setQueryData(queryKeys.form(form.id), fresh)
        store.getState().reset(fresh.schema, fresh.revision, fresh.updatedAt)
        toast.success("Loaded the latest version")
      } catch (e) {
        toast.error(errorMessage(e))
      }
    },
    /** Rebase local edits onto the newest revision and save them over it. */
    keepMine: async () => {
      try {
        const fresh = await latest()
        store.getState().patchSave({ revision: fresh.revision, status: "dirty", error: null })
        await flush()
      } catch (e) {
        toast.error(errorMessage(e))
      }
    },
  }
}

/** `onOpenPalette`: set on small screens, where the elements panel is closed and "Add" has to stay in reach. */
export function SaveStatusBar({ onOpenPalette }: { onOpenPalette?: () => void }) {
  const { readOnly, readOnlyReason, flush } = useBuilderContext()
  const save = useBuilder((s) => s.save)
  const dirty = useBuilder(isDirty)
  const canUndo = useBuilder((s) => s.past.length > 0)
  const canRedo = useBuilder((s) => s.future.length > 0)
  const store = useBuilderStoreApi()
  const conflict = useConflictActions()

  if (readOnly) {
    return (
      <footer className="flex h-12 shrink-0 items-center gap-2 border-t px-4 text-sm text-muted-foreground">
        <EyeIcon className="size-4" />
        {readOnlyReason}
      </footer>
    )
  }

  const status = (() => {
    switch (save.status) {
      case "saving":
        return (
          <>
            <Spinner /> Saving…
          </>
        )
      case "error":
        return (
          <>
            <CircleAlertIcon className="size-4 text-destructive" />
            <span>Couldn&apos;t save. Retrying…</span>
            <Button variant="link" size="sm" className="h-auto p-0" onClick={() => void flush()}>
              Retry now
            </Button>
          </>
        )
      case "conflict":
        return (
          <>
            <CircleAlertIcon className="size-4 text-amber-600" />
            <span className="hidden sm:inline">This form was changed in another tab or by a teammate.</span>
            <span className="sm:hidden">Changed elsewhere.</span>
            <Button variant="outline" size="xs" onClick={() => void conflict.loadLatest()}>
              Load latest
            </Button>
            <Button variant="ghost" size="xs" onClick={() => void conflict.keepMine()}>
              Keep mine
            </Button>
          </>
        )
      default:
        return dirty ? (
          <span className="text-muted-foreground">Form not saved yet</span>
        ) : (
          <>
            <CheckIcon className="size-4 shrink-0 text-emerald-600" />
            <span className="max-sm:hidden">Form saved</span>
            <span className="sm:hidden">Saved</span>
          </>
        )
    }
  })()

  return (
    <footer className="flex h-12 shrink-0 items-center gap-2 border-t bg-background px-4 text-sm">
      <div className="flex min-w-0 flex-1 items-center gap-2" role="status" aria-live="polite">
        {status}
      </div>
      {/* A conflict has to be settled first, and on a phone its buttons need the space. */}
      <div className={cn("flex items-center gap-2", save.status === "conflict" && "max-sm:hidden")}>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button variant="ghost" size="icon-sm" aria-label="Undo" disabled={!canUndo} onClick={() => store.getState().undo()}>
              <Undo2Icon />
            </Button>
          </TooltipTrigger>
          <TooltipContent>
            Undo <Kbd>⌘Z</Kbd>
          </TooltipContent>
        </Tooltip>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button variant="ghost" size="icon-sm" aria-label="Redo" disabled={!canRedo} onClick={() => store.getState().redo()}>
              <Redo2Icon />
            </Button>
          </TooltipTrigger>
          <TooltipContent>
            Redo <Kbd>⇧⌘Z</Kbd>
          </TooltipContent>
        </Tooltip>
        <Button size="sm" disabled={!dirty || save.status === "saving" || save.status === "conflict"} onClick={() => void flush()}>
          Save<span className="max-sm:sr-only"> changes</span>
        </Button>
        {onOpenPalette && (
          <Button variant="outline" size="sm" onClick={onOpenPalette}>
            <PlusIcon data-icon="inline-start" /> Add field
          </Button>
        )}
      </div>
    </footer>
  )
}
