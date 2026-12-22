"use client"

import { useDroppable } from "@dnd-kit/core"
import { SortableContext, verticalListSortingStrategy } from "@dnd-kit/sortable"
import { CircleHelpIcon, MoreHorizontalIcon, PlusIcon } from "lucide-react"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { useUpdateFormMeta } from "@/features/forms/api"
import type { FormPage } from "@/features/forms/types"
import { errorMessage } from "@/lib/api/errors"
import { cn } from "@/lib/utils"
import { toast } from "sonner"
import { useBuilderContext } from "../context"
import { FIELD_REGISTRY, QUICK_ADD } from "../fields/registry"
import { removePage, renamePage } from "../lib/definition"
import { pageDropId, type DropData } from "../lib/dnd"
import { currentPageId, useBuilder, useBuilderStoreApi } from "../store"
import { FieldCard } from "./field-card"

/** Title and description are form metadata (not the draft schema): saved on blur. */
function TitleEditor() {
  const { form, readOnly } = useBuilderContext()
  const update = useUpdateFormMeta(form.id)
  const [title, setTitle] = useState(form.title)
  const [description, setDescription] = useState(form.description ?? "")
  // Follow changes made elsewhere (Form settings), or a later blur here would save the old text back.
  const [saved, setSaved] = useState({ title: form.title, description: form.description })
  if (saved.title !== form.title || saved.description !== form.description) {
    setSaved({ title: form.title, description: form.description })
    if (saved.title !== form.title) setTitle(form.title)
    if (saved.description !== form.description) setDescription(form.description ?? "")
  }

  const commit = (patch: { title?: string; description?: string | null }) =>
    update.mutate(patch, { onError: (e) => toast.error(errorMessage(e)) })

  if (readOnly) {
    return (
      <div className="mb-8 space-y-2">
        <h1 className="text-3xl font-semibold tracking-tight">{form.title}</h1>
        {form.description && <p className="whitespace-pre-line text-muted-foreground">{form.description}</p>}
      </div>
    )
  }

  return (
    <div className="mb-8 space-y-1">
      <Input
        value={title}
        aria-label="Form title"
        maxLength={200}
        onChange={(e) => setTitle(e.target.value)}
        onBlur={() => {
          const next = title.trim()
          if (!next) setTitle(form.title)
          else if (next !== form.title) commit({ title: next })
        }}
        onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
        className="h-auto border-transparent px-0 text-3xl font-semibold tracking-tight shadow-none hover:border-border focus-visible:border-border focus-visible:px-2 md:text-3xl dark:bg-transparent"
      />
      <Textarea
        value={description}
        aria-label="Form description"
        maxLength={2000}
        placeholder="Add a description (optional)"
        onChange={(e) => setDescription(e.target.value)}
        onBlur={() => {
          const next = description.trim()
          if (next !== (form.description ?? "")) commit({ description: next || null })
        }}
        rows={1}
        className="min-h-0 resize-none border-transparent px-0 text-muted-foreground shadow-none hover:border-border focus-visible:border-border focus-visible:px-2 dark:bg-transparent"
      />
    </div>
  )
}

/** Empty canvas: matches the design ("Get started with these Form Fields"). Also a drop target. */
function EmptyState({ pageId }: { pageId: string }) {
  const { insertField, readOnly } = useBuilderContext()
  const data: DropData = { kind: "page", pageId }
  const { setNodeRef, isOver } = useDroppable({ id: pageDropId(pageId), data, disabled: readOnly })
  return (
    <div
      ref={setNodeRef}
      className={cn("flex flex-col items-center rounded-2xl border border-dashed px-6 py-14 text-center transition-colors", isOver && "border-primary bg-primary/5")}
    >
      <CircleHelpIcon className="mb-4 size-6 text-muted-foreground" />
      <h2 className="font-semibold">Get started with these Form Fields</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        {readOnly ? "This form has no fields yet." : "Or drag & drop items from the left to this area to start building"}
      </p>
      {!readOnly && (
        <div className="mt-6 grid w-full max-w-xl grid-cols-2 gap-3 sm:grid-cols-3">
          {QUICK_ADD.map((type) => {
            const meta = FIELD_REGISTRY[type]
            return (
              <button
                key={type}
                type="button"
                onClick={() => insertField(type)}
                className="flex flex-col items-center gap-2 rounded-xl border bg-card px-3 py-4 text-sm font-medium shadow-xs transition-colors hover:border-foreground/20 hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none"
              >
                <meta.icon className="size-5 text-muted-foreground" />
                Add {meta.label}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}

function PageSection({ page, index, total }: { page: FormPage; index: number; total: number }) {
  const store = useBuilderStoreApi()
  const fields = useBuilder((s) => s.def.fields)
  const { readOnly, dropIndicator, insertingDrag } = useBuilderContext()
  const added = useBuilder((s) => s.addedId === page.id)
  const current = useBuilder((s) => currentPageId(s) === page.id) && !readOnly
  const focusPage = () => store.getState().focusPage(page.id)
  const data: DropData = { kind: "page", pageId: page.id }
  const { setNodeRef, isOver } = useDroppable({ id: pageDropId(page.id), data, disabled: readOnly })
  const pageTarget = dropIndicator && "pageId" in dropIndicator && dropIndicator.pageId === page.id && insertingDrag

  return (
    <section id={`page-${page.id}`} aria-label={page.title || `Page ${index + 1}`} className="flex scroll-mt-4 flex-col gap-3">
      {total > 1 && (
        <div className="mt-4 flex items-center gap-3 first:mt-0" onClick={readOnly ? undefined : focusPage}>
          <div className={cn("h-px flex-1 bg-border", current && "bg-primary/50")} />
          {readOnly ? (
            <span className="text-xs font-medium text-muted-foreground">{page.title || `Page ${index + 1}`}</span>
          ) : (
            <input
              aria-label={`Page ${index + 1} title`}
              defaultValue={page.title ?? ""}
              placeholder={`Page ${index + 1}`}
              maxLength={200}
              onFocus={focusPage}
              onBlur={(e) => store.getState().apply((d) => renamePage(d, page.id, e.target.value.trim()))}
              className={cn(
                "field-sizing-content max-w-48 min-w-16 rounded bg-transparent max-md:py-1.5 text-center text-xs font-medium text-muted-foreground outline-none placeholder:text-muted-foreground focus:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50",
                current && "text-primary placeholder:text-primary",
              )}
            />
          )}
          <span className="text-xs text-muted-foreground tabular-nums">
            {page.fieldIds.length} {page.fieldIds.length === 1 ? "field" : "fields"}
          </span>
          <div className={cn("h-px flex-1 bg-border", current && "bg-primary/50")} />
          {!readOnly && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon-xs" aria-label={`Page ${index + 1} options`}>
                  <MoreHorizontalIcon />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onSelect={() => store.getState().apply((d) => removePage(d, page.id))}>
                  Remove page break (merge {index === 0 ? "into next" : "into previous"} page)
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
      )}
      <SortableContext items={page.fieldIds} strategy={verticalListSortingStrategy}>
        <div
          ref={setNodeRef}
          onClick={page.fieldIds.length === 0 && !readOnly ? focusPage : undefined}
          onAnimationEnd={(e) => e.target === e.currentTarget && added && store.getState().clearAdded()}
          className={cn(
            "flex min-h-16 flex-col gap-3 rounded-xl transition-colors",
            page.fieldIds.length === 0 && "border border-dashed p-4",
            page.fieldIds.length === 0 && current && "border-primary/50",
            (isOver || pageTarget) && page.fieldIds.length === 0 && "border-primary bg-primary/5",
            added && "animate-just-added",
          )}
        >
          {page.fieldIds.map((id, i) => {
            const field = fields[id]
            return field ? <FieldCard key={id} field={field} pageId={page.id} index={i} count={page.fieldIds.length} /> : null
          })}
          {page.fieldIds.length === 0 && <p className="m-auto text-sm text-muted-foreground">{current ? "New fields go here. Click one in the list, or drag it in." : "Drop fields here"}</p>}
        </div>
      </SortableContext>
    </section>
  )
}

export function BuilderCanvas({ onOpenPalette }: { onOpenPalette?: () => void }) {
  const pages = useBuilder((s) => s.def.pages)
  const empty = useBuilder((s) => Object.keys(s.def.fields).length === 0 && s.def.pages.length === 1)
  const select = useBuilder((s) => s.select)
  const { readOnly } = useBuilderContext()

  return (
    <div
      className="h-full overflow-y-auto bg-muted/40"
      onClick={(e) => {
        if (e.target === e.currentTarget) select(null)
      }}
    >
      <div className="mx-auto w-full max-w-2xl px-4 py-8 md:py-12">
        <TitleEditor />
        {empty ? (
          <EmptyState pageId={pages[0]!.id} />
        ) : (
          <div className="flex flex-col gap-3">
            {pages.map((page, i) => (
              <PageSection key={page.id} page={page} index={i} total={pages.length} />
            ))}
          </div>
        )}
        {!readOnly && onOpenPalette && !empty && (
          <Button variant="outline" className="mt-4 w-full border-dashed lg:hidden" onClick={onOpenPalette}>
            <PlusIcon data-icon="inline-start" />
            Add field
          </Button>
        )}
      </div>
    </div>
  )
}
