"use client"

import { LayoutTemplateIcon, SearchIcon, Trash2Icon } from "lucide-react"
import { useRouter, useSearchParams } from "next/navigation"
import { useState } from "react"
import { toast } from "sonner"
import { PageHeader } from "@/components/app/page-header"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group"
import { Skeleton } from "@/components/ui/skeleton"
import { Spinner } from "@/components/ui/spinner"
import { useCreateForm } from "@/features/forms/api"
import { DEFAULT_SETTINGS, type FormTheme } from "@/features/forms/types"
import { FormPreview } from "@/features/renderer/form-preview"
import { DEFAULT_THEME, effectiveTheme } from "@/features/themes/theme"
import { useWorkspace } from "@/features/workspaces/context"
import { useDebounced } from "@/hooks/use-debounced"
import { errorMessage } from "@/lib/api/errors"
import { workspacePath } from "@/lib/navigation"
import { useDeleteTemplate, useTemplate, useTemplates, type TemplateSummary } from "../api"

const PREVIEW_THEME: FormTheme = { ...DEFAULT_THEME, logoFileId: null, hideBranding: false, useBrandKit: true, layout: "classic", customCss: "" }

const count = (n: number, noun: string) => `${n} ${noun}${n === 1 ? "" : "s"}`

/** /w/[workspace]/templates: saved and built-in starting points, by category. */
export function TemplatesView() {
  const { workspace, can } = useWorkspace()
  const router = useRouter()
  const [search, setSearch] = useState("")
  const q = useDebounced(search.trim(), 250)
  const templates = useTemplates(workspace.id, q)
  const create = useCreateForm(workspace.id)
  const remove = useDeleteTemplate(workspace.id)
  const [previewing, setPreviewing] = useState<TemplateSummary | null>(null)
  const [deleting, setDeleting] = useState<TemplateSummary | null>(null)
  const canUse = can("EDITOR")

  const [category, setCategory] = useState<string | null>(null)
  const categories = Map.groupBy(templates.data ?? [], (t) => t.category)
  // A search may leave the chosen category empty: it stays chosen, so clearing the search brings it back.
  const shown = [...categories].filter(([name]) => !category || name === category)
  const chips = [null, ...new Set([...(category ? [category] : []), ...categories.keys()])].sort((a, b) => (a === null ? -1 : b === null ? 1 : a.localeCompare(b)))
  // Coming from an open folder: the new form goes in it.
  const folderId = useSearchParams().get("folder") ?? undefined
  const use = (t: TemplateSummary) =>
    create.mutate(
      { templateId: t.id, folderId },
      {
        onSuccess: ({ form }) => router.push(workspacePath(workspace.slug, `/forms/${form.id}/edit`)),
        onError: (e) => toast.error(errorMessage(e)),
      },
    )

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6">
      <PageHeader title="Templates" description="Start from a ready-made form, or save one of yours from its ⋯ menu." />
      <InputGroup className="sm:max-w-80">
        <InputGroupAddon>
          <SearchIcon />
        </InputGroupAddon>
        <InputGroupInput value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search templates" aria-label="Search templates" />
        {templates.isFetching && (
          <InputGroupAddon align="inline-end">
            <Spinner />
          </InputGroupAddon>
        )}
      </InputGroup>

      {chips.length > 2 && (
        <div role="group" aria-label="Category" className="-mt-2 flex gap-2 max-sm:-mx-4 max-sm:overflow-x-auto max-sm:px-4 max-sm:[scrollbar-width:none] sm:flex-wrap">
          {chips.map((name) => (
            <Button
              key={name ?? ""}
              variant={category === name ? "default" : "outline"}
              size="sm"
              className="shrink-0 rounded-full"
              aria-pressed={category === name}
              onClick={() => setCategory(name)}
            >
              {name ?? "All"}
              <span className="text-xs tabular-nums opacity-70">{` ${name ? (categories.get(name)?.length ?? 0) : (templates.data?.length ?? 0)}`}</span>
            </Button>
          ))}
        </div>
      )}

      {templates.isPending ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" role="status" aria-label="Loading templates">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="h-40 rounded-xl" />
          ))}
        </div>
      ) : templates.isError ? (
        <p className="py-10 text-center text-sm text-destructive">{errorMessage(templates.error)}</p>
      ) : shown.length === 0 ? (
        <div className="flex flex-col items-center gap-3 py-16 text-center">
          <LayoutTemplateIcon className="size-8 text-muted-foreground" />
          <p className="font-medium">
            No templates match “{q}”{category && ` in ${category}`}
          </p>
          {category && categories.size > 0 && (
            <Button variant="outline" size="sm" onClick={() => setCategory(null)}>
              Search in all categories
            </Button>
          )}
        </div>
      ) : (
        shown.map(([category, list]) => (
          <section key={category} aria-label={category}>
            <h2 className="mb-3 text-sm font-semibold">{category}</h2>
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {list.map((t) => (
                <li key={t.id}>
                  <Card className="h-full gap-3 p-5">
                    <div className="flex items-start gap-2">
                      <h3 className="min-w-0 flex-1 font-medium break-words">{t.name}</h3>
                      {!t.builtIn && canUse && (
                        <Button variant="ghost" size="icon-xs" aria-label={`Delete template ${t.name}`} onClick={() => setDeleting(t)}>
                          <Trash2Icon />
                        </Button>
                      )}
                    </div>
                    {t.description && <p className="line-clamp-3 text-sm text-muted-foreground">{t.description}</p>}
                    <p className="mt-auto text-xs text-muted-foreground">
                      {count(t.questionCount, "question")} · {count(t.pageCount, "page")}
                    </p>
                    <div className="flex gap-2">
                      <Button variant="outline" size="sm" aria-label={`Preview ${t.name}`} onClick={() => setPreviewing(t)}>
                        Preview
                      </Button>
                      {canUse && (
                        <Button size="sm" aria-label={`Use ${t.name}`} disabled={create.isPending} onClick={() => use(t)}>
                          {create.isPending && create.variables.templateId === t.id && <Spinner data-icon="inline-start" />}
                          Use template
                        </Button>
                      )}
                    </div>
                  </Card>
                </li>
              ))}
            </ul>
          </section>
        ))
      )}

      <TemplatePreview template={previewing} onClose={() => setPreviewing(null)} onUse={canUse ? use : undefined} pending={create.isPending} />

      <AlertDialog open={deleting !== null} onOpenChange={(o) => !o && setDeleting(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete the template “{deleting?.name}”?</AlertDialogTitle>
            <AlertDialogDescription>Forms made from it are not affected. This can&apos;t be undone.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => deleting && remove.mutate(deleting.id, { onSuccess: () => toast.success("Template deleted"), onError: (e) => toast.error(errorMessage(e)) })}
            >
              Delete template
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}

function TemplatePreview({ template, onClose, onUse, pending }: { template: TemplateSummary | null; onClose: () => void; onUse?: (t: TemplateSummary) => void; pending: boolean }) {
  const { workspace } = useWorkspace()
  const full = useTemplate(workspace.id, template?.id ?? null)
  return (
    <Dialog open={template !== null} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="flex h-[90svh] max-w-[calc(100%-1rem)] flex-col gap-0 p-0 sm:max-w-4xl">
        <DialogHeader className="flex-row items-center justify-between gap-3 border-b px-5 py-3 pr-12">
          <div className="min-w-0">
            <DialogTitle className="truncate">{template?.name}</DialogTitle>
            <DialogDescription className="text-xs">Try it out: nothing you enter here is saved.</DialogDescription>
          </div>
          {template && onUse && (
            <Button size="sm" disabled={pending} onClick={() => onUse(template)}>
              {pending && <Spinner data-icon="inline-start" />}
              Use template
            </Button>
          )}
        </DialogHeader>
        <div className="min-h-0 flex-1 overflow-y-auto">
          {full.data ? (
            <FormPreview
              key={full.data.id}
              form={{ title: full.data.name, description: full.data.description, settings: { ...DEFAULT_SETTINGS, submitLabel: full.data.submitLabel ?? undefined } }}
              definition={full.data.schema}
              theme={effectiveTheme(PREVIEW_THEME, workspace.brandKit)}
              className="min-h-full"
            />
          ) : (
            <div className="flex h-full items-center justify-center p-8 text-sm text-muted-foreground">{full.isError ? errorMessage(full.error) : <Spinner />}</div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
