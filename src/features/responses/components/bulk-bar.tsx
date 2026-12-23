"use client"

import { BanIcon, CheckIcon, ChevronDownIcon, FileDownIcon, TagIcon, Trash2Icon, UserCheckIcon, XIcon } from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"
import { ConfirmDialog } from "@/components/app/confirm-dialog"
import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { useWorkspace } from "@/features/workspaces/context"
import { errorMessage } from "@/lib/api/errors"
import { useBulkReview, useResponseTags, type BulkReview } from "../review"
import { STAGES, type StatusFilter, type Submission } from "../types"
import { useResponseActions } from "../undo"
import { PersonLabel, usePeople } from "./assignee"
import { StageLabel } from "./stage"

/** One click on a tag is enough. */
function TagChoices({ title, tags, onPick }: { title: string; tags: string[]; onPick: (tag: string) => void }) {
  if (tags.length === 0) return null
  return (
    <div role="group" aria-label={`${title} a tag`} className="flex flex-wrap items-center gap-1.5">
      <span className="w-full text-xs text-muted-foreground">{title}</span>
      {tags.map((t) => (
        <Button key={t} type="button" size="xs" variant="outline" className="max-w-full rounded-full" aria-label={`${title} ${t}`} onClick={() => onPick(t)}>
          <span className="truncate">{t}</span>
        </Button>
      ))}
    </div>
  )
}

/** What can be done with the ticked responses. */
export function BulkBar({
  formId,
  status,
  selected,
  onClear,
  onPdf,
}: {
  formId: string
  status: StatusFilter
  selected: Submission[]
  onClear: () => void
  onPdf: (ids: string[]) => void
}) {
  const { can } = useWorkspace()
  const actions = useResponseActions(formId)
  const review = useBulkReview(formId)
  const people = usePeople()
  const known = useResponseTags(formId).data?.map((t) => t.tag) ?? []
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [tagsOpen, setTagsOpen] = useState(false)

  const n = selected.length
  const ids = selected.map((s) => s.id)
  /** Runs an action on the ticked rows; each one shows its own Undo. */
  const run = (action: (rows: Submission[]) => void) => {
    action(selected)
    setConfirmDelete(false)
    onClear()
  }
  const change = (what: Omit<BulkReview, "ids">, done: string) =>
    review.mutate(
      { ids, ...what },
      { onSuccess: ({ affected }) => toast.success(`${affected === 1 ? "1 response" : `${affected} responses`} ${done}`), onError: (e) => toast.error(errorMessage(e)) },
    )
  const tag = (how: "addTags" | "removeTags", tags: string[]) => {
    change({ [how]: tags }, how === "addTags" ? `tagged “${tags.join(", ")}”` : `no longer tagged “${tags.join(", ")}”`)
    setTagsOpen(false)
  }
  const used = [...new Set(selected.flatMap((s) => s.tags))]
  const offered = known.filter((t) => !selected.every((s) => s.tags.includes(t))).slice(0, 12)

  return (
    <div className="flex flex-wrap items-center gap-2 rounded-lg border bg-muted/50 px-3 py-2 text-sm" role="region" aria-label="Bulk actions">
      <span className="font-medium">{n} selected</span>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" size="sm" disabled={review.isPending}>
            Stage <ChevronDownIcon data-icon="inline-end" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent>
          {STAGES.map((s) => (
            <DropdownMenuItem key={s.id} onSelect={() => change({ stage: s.id }, `moved to ${s.label}`)}>
              <StageLabel stage={s.id} />
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
      <Popover open={tagsOpen} onOpenChange={setTagsOpen}>
        <PopoverTrigger asChild>
          <Button variant="outline" size="sm" disabled={review.isPending}>
            <TagIcon data-icon="inline-start" /> Tags
          </Button>
        </PopoverTrigger>
        <PopoverContent align="start">
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault()
              const tags = [...new Set(String(new FormData(e.currentTarget).get("tag") ?? "").split(",").map((t) => t.trim()).filter(Boolean))]
              if (tags.length) tag("addTags", tags)
            }}
          >
            <Input name="tag" aria-label="New tag" placeholder="New tag" maxLength={40} autoFocus autoComplete="off" className="h-8" />
            <Button type="submit" size="sm">
              Add
            </Button>
          </form>
          <TagChoices title="Add" tags={offered} onPick={(t) => tag("addTags", [t])} />
          <TagChoices title="Remove" tags={used} onPick={(t) => tag("removeTags", [t])} />
        </PopoverContent>
      </Popover>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" size="sm" disabled={review.isPending}>
            <UserCheckIcon data-icon="inline-start" /> Assign
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent className="max-h-72 w-56 overflow-y-auto">
          {people.map((p) => (
            <DropdownMenuItem key={p.id} onSelect={() => change({ assigneeId: p.id }, `assigned to ${p.name || p.email}`)}>
              <PersonLabel person={p} />
            </DropdownMenuItem>
          ))}
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={() => change({ assigneeId: null }, "assigned to nobody")}>Nobody</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <Button variant="outline" size="sm" onClick={() => onPdf(ids)}>
        <FileDownIcon data-icon="inline-start" /> PDF
      </Button>
      {can("EDITOR") && (
        <>
          {(status === "complete" || status === "all") && (
            <Button variant="outline" size="sm" onClick={() => run(actions.markSpam)}>
              <BanIcon data-icon="inline-start" /> Mark as spam
            </Button>
          )}
          {(status === "spam" || status === "all") && (
            <Button variant="outline" size="sm" onClick={() => run(actions.restore)}>
              <CheckIcon data-icon="inline-start" /> Not spam
            </Button>
          )}
          <Button variant="outline" size="sm" className="text-destructive hover:text-destructive" onClick={() => (n > 1 ? setConfirmDelete(true) : run(actions.remove))}>
            <Trash2Icon data-icon="inline-start" /> Delete
          </Button>
        </>
      )}
      <Button variant="ghost" size="sm" className="ml-auto" onClick={onClear}>
        <XIcon data-icon="inline-start" /> Clear
      </Button>
      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title={`Delete ${n} responses?`}
        description="You can undo for a few seconds. After that, the answers and uploaded files are gone for good."
        action="Delete"
        onConfirm={() => run(actions.remove)}
      />
    </div>
  )
}
