"use client"

import { BookmarkPlusIcon, LockIcon, MoreHorizontalIcon, SquareKanbanIcon, TableIcon, Trash2Icon, PencilIcon, SaveIcon } from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"
import { SubmitButton } from "@/components/app/submit-button"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { useWorkspace } from "@/features/workspaces/context"
import { errorMessage } from "@/lib/api/errors"
import { cn } from "@/lib/utils"
import { useDeleteView, useSaveView, useSavedViews } from "../review"
import type { SavedView } from "../types"
import { sameView, type ResponseFilterState } from "../use-response-filters"

const onError = (e: unknown) => toast.error(errorMessage(e))
const PLAIN = { layout: "table", filters: { status: "complete" } } as const

/** Saved combinations of filters and layout: for the whole team, or only for whoever made them. */
export function ViewsBar({ formId, state }: { formId: string; state: ResponseFilterState }) {
  const { can } = useWorkspace()
  const views = useSavedViews(formId).data ?? []
  const save = useSaveView(formId)
  const remove = useDeleteView(formId)
  const [naming, setNaming] = useState<{ id?: string; name: string; shared: boolean } | null>(null)

  const shown = { filters: { ...state.filters, from: undefined, to: undefined }, layout: state.layout }
  const active = state.preset === "all" ? views.find((v) => sameView(v, shown)) : undefined
  const plain = state.preset === "all" && sameView(PLAIN, shown)
  const editable = can("REVIEWER")
  if (views.length === 0 && plain) return null

  const chip = (on: boolean) =>
    cn("inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-sm transition-colors hover:bg-muted", on && "border-primary/40 bg-primary/5 font-medium")
  const submit = () => {
    if (!naming?.name.trim()) return
    // Renaming keeps what the view shows; a new view saves what is on screen.
    const existing = views.find((v) => v.id === naming.id)
    save.mutate(
      { id: naming.id, name: naming.name.trim(), shared: naming.shared, layout: existing?.layout ?? shown.layout, filters: existing?.filters ?? shown.filters },
      { onSuccess: () => (setNaming(null), toast.success(naming.id ? "View changed" : naming.shared ? "View saved for your team" : "View saved, only for you")), onError },
    )
  }
  const update = (v: SavedView) => save.mutate({ id: v.id, name: v.name, shared: v.shared, ...shown }, { onSuccess: () => toast.success(`“${v.name}” now shows this`), onError })

  return (
    <nav aria-label="Saved views" className="flex flex-wrap items-center gap-1.5">
      <button type="button" className={chip(plain)} aria-pressed={plain} onClick={() => state.show(null)}>
        All responses
      </button>
      {views.map((v) => (
        <span key={v.id} className="inline-flex items-center">
          <button
            type="button"
            className={cn(chip(active?.id === v.id), editable && "rounded-r-none border-r-0 pr-1.5")}
            aria-pressed={active?.id === v.id}
            onClick={() => state.show(v)}
          >
            {v.layout === "board" ? (
              <SquareKanbanIcon className="size-3.5 text-muted-foreground" aria-label="Board" />
            ) : (
              <TableIcon className="size-3.5 text-muted-foreground" aria-hidden />
            )}
            <span className="max-w-40 truncate">{v.name}</span>
            {!v.shared && <LockIcon className="size-3 text-muted-foreground" aria-label="Only you see it" />}
          </button>
          {editable && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button type="button" className={cn(chip(active?.id === v.id), "rounded-l-none border-l-0 px-1 max-md:px-2.5")} aria-label={`Options for ${v.name}`}>
                  <MoreHorizontalIcon className="size-3.5" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                {active?.id !== v.id && (
                  <DropdownMenuItem onSelect={() => update(v)}>
                    <SaveIcon /> Replace with what&apos;s on screen
                  </DropdownMenuItem>
                )}
                <DropdownMenuItem onSelect={() => setNaming({ id: v.id, name: v.name, shared: v.shared })}>
                  <PencilIcon /> {v.mine ? "Rename or share" : "Rename"}
                </DropdownMenuItem>
                <DropdownMenuItem
                  variant="destructive"
                  onSelect={() => remove.mutate(v.id, { onSuccess: () => toast.success("View deleted. The responses are unchanged."), onError })}
                >
                  <Trash2Icon /> Delete view
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </span>
      ))}
      {editable && !active && !plain && (
        <Button variant="ghost" size="sm" onClick={() => setNaming({ name: "", shared: true })}>
          <BookmarkPlusIcon data-icon="inline-start" /> Save this view
        </Button>
      )}

      <Dialog open={naming !== null} onOpenChange={(o) => !o && setNaming(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>{naming?.id ? "Change view" : "Save this view"}</DialogTitle>
            <DialogDescription>
              {naming?.id ? "What it shows stays the same." : state.preset === "all" ? "“Me” means whoever is looking." : "The date range isn't saved."}
            </DialogDescription>
          </DialogHeader>
          <form
            className="flex flex-col gap-4"
            onSubmit={(e) => {
              e.preventDefault()
              submit()
            }}
          >
            <Input
              autoFocus
              aria-label="Name of the view"
              maxLength={60}
              placeholder="e.g. My open requests"
              value={naming?.name ?? ""}
              onChange={(e) => setNaming((n) => n && { ...n, name: e.target.value })}
            />
            {(!naming?.id || views.find((v) => v.id === naming.id)?.mine) && (
              <Label className="items-start justify-between gap-4 font-normal">
                <span className="flex flex-col gap-1">
                  <span className="font-medium">Share with the team</span>
                  <span className="leading-snug text-muted-foreground">{naming?.shared ? "Everyone who can see the responses can open this view." : "Only you see this view."}</span>
                </span>
                <Switch checked={naming?.shared ?? true} onCheckedChange={(shared) => setNaming((n) => n && { ...n, shared })} />
              </Label>
            )}
            <SubmitButton className="self-end" pending={save.isPending} disabled={!naming?.name.trim()}>
              Save
            </SubmitButton>
          </form>
        </DialogContent>
      </Dialog>
    </nav>
  )
}
