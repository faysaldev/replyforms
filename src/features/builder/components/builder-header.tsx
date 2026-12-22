"use client"

import {
  ArchiveRestoreIcon,
  ArrowLeftIcon,
  CheckIcon,
  ChevronRightIcon,
  CopyIcon,
  EyeIcon,
  FileTextIcon,
  HistoryIcon,
  InfoIcon,
  LanguagesIcon,
  PauseCircleIcon,
  PaletteIcon,
  PlugIcon,
  SettingsIcon,
  Share2Icon,
  TriangleAlertIcon,
  WorkflowIcon,
  SparklesIcon,
} from "lucide-react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useMemo, type ReactNode } from "react"
import { toast } from "sonner"
import { UserAvatar } from "@/components/app/user-avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { DropdownMenuItem, DropdownMenuSeparator } from "@/components/ui/dropdown-menu"
import { Spinner } from "@/components/ui/spinner"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { usePublishForm, useUnarchiveForm, useUnpublishForm } from "@/features/forms/api"
import { FormActionsMenu } from "@/features/forms/components/form-actions-menu"
import { FormTabs } from "@/features/forms/components/form-tabs"
import { StatusBadge } from "@/features/forms/components/status-badge"
import { useWorkspace } from "@/features/workspaces/context"
import { ApiError, errorMessage } from "@/lib/api/errors"
import { formatDate } from "@/lib/format"
import { workspacePath } from "@/lib/navigation"
import { useBuilderContext } from "../context"
import { estimateSeconds, formatDuration } from "../lib/estimate"
import { logicIssues } from "@/features/logic/validate"
import { scrollToElement } from "@/lib/motion"
import { isDirty, useBuilder, useBuilderStoreApi } from "../store"

function Meta({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <span className="text-xs text-muted-foreground">{label}</span>
      <div className="flex min-w-0 items-center gap-1.5 text-sm font-medium">{children}</div>
    </div>
  )
}

/** Maps server publish issues (`fields.<id>.<prop>`, `pages.<id>`, `fields`) onto fields. */
function issuesByField(error: ApiError): Record<string, string[]> {
  const out: Record<string, string[]> = {}
  for (const d of error.details) {
    const [root, id] = d.path.split(".")
    const key = root === "fields" && id ? id : root === "logic" && id ? `logic:${id}` : "form"
    ;(out[key] ??= []).push(d.message)
  }
  return out
}

/** The live form is behind the draft. */
function usePendingChanges(): boolean {
  const { form } = useBuilderContext()
  const dirty = useBuilder(isDirty)
  return form.status === "PUBLISHED" && (form.hasUnpublishedChanges || dirty)
}

function PublishButton() {
  const { form, flush } = useBuilderContext()
  const store = useBuilderStoreApi()
  const publish = usePublishForm()
  const unarchive = useUnarchiveForm()
  const live = form.status === "PUBLISHED"
  const pending = usePendingChanges()

  if (form.status === "ARCHIVED") {
    return (
      <Button variant="outline" disabled={unarchive.isPending} onClick={() => unarchive.mutate(form.id, { onSuccess: () => toast.success("Form unarchived"), onError: (e) => toast.error(errorMessage(e)) })}>
        <ArchiveRestoreIcon data-icon="inline-start" /> Unarchive
      </Button>
    )
  }

  const onPublish = async () => {
    await flush()
    const save = store.getState().save
    if (save.status === "error" || save.status === "conflict") {
      toast.error("Save your changes before publishing.")
      return
    }
    publish.mutate(form.id, {
      onSuccess: (published) => {
        store.getState().setIssues({})
        toast.success(`Version ${published.publishedVersion} is live`, {
          action: { label: "Copy link", onClick: () => void navigator.clipboard.writeText(`${window.location.origin}/f/${published.slug}`) },
          description: "Share it from the Share button.",
        })
      },
      onError: (error) => {
        if (error instanceof ApiError && error.status === 422) {
          const issues = issuesByField(error)
          store.getState().setIssues(issues)
          const first = Object.keys(issues).find((k) => store.getState().def.fields[k])
          if (first) {
            store.getState().select(first)
            scrollToElement(`field-${first}`)
          }
          toast.error(error.details.length === 1 ? error.details[0]!.message : `Fix ${error.details.length} issues before publishing`)
          return
        }
        toast.error(errorMessage(error))
      },
    })
  }

  if (live && !pending) {
    return (
      <Button variant="outline" disabled>
        <CheckIcon data-icon="inline-start" /> Published
      </Button>
    )
  }
  return (
    <Button id="publish-form" onClick={() => void onPublish()} disabled={publish.isPending}>
      {publish.isPending ? <Spinner data-icon="inline-start" /> : <SparklesIcon data-icon="inline-start" />}
      {form.publishedVersion ? "Publish changes" : "Publish"}
    </Button>
  )
}

export function BuilderHeader({ onPreview, onVersions, onDetails, onShare, onLogic, onLanguages, onDesign, onIntegrations }: { onPreview: () => void; onVersions: () => void; onDetails: () => void; onShare: () => void; onLogic: () => void; onLanguages: () => void; onDesign: () => void; onIntegrations: () => void }) {
  const { form, readOnly } = useBuilderContext()
  const { workspace } = useWorkspace()
  const router = useRouter()
  const def = useBuilder((s) => s.def)
  const formIssues = useBuilder((s) => s.issues.form)
  const logicIssueCount = useBuilder((s) => Object.keys(s.issues).filter((k) => k.startsWith("logic:")).length)
  const ruleCount = useBuilder((s) => s.def.logic.length + s.def.variables.length + s.def.endings.length)
  const wrongRules = useMemo(() => Object.keys(logicIssues(def)).length, [def])
  const pending = usePendingChanges()
  const unpublish = useUnpublishForm()
  const estimate = useMemo(() => formatDuration(estimateSeconds(def)), [def])
  const formsPath = workspacePath(workspace.slug, "/forms")
  const publicUrl = `${typeof window === "undefined" ? "" : window.location.origin}/f/${form.slug}`

  const copyLink = () =>
    navigator.clipboard.writeText(publicUrl).then(
      () => toast.success(form.status === "PUBLISHED" ? "Link copied" : "Link copied. It works once the form is published."),
      () => toast.error("Couldn't copy the link"),
    )

  return (
    <>
      <header className="flex h-14 shrink-0 items-center gap-2 border-b px-3 md:px-4">
        <Button variant="ghost" size="icon-sm" asChild>
          <Link href={formsPath} aria-label="Back to forms">
            <ArrowLeftIcon />
          </Link>
        </Button>
        <nav aria-label="Breadcrumb" className="flex min-w-16 items-center gap-1.5 text-sm">
          <Link href={formsPath} className="hidden whitespace-nowrap text-muted-foreground hover:text-foreground 2xl:inline">
            Form Builder
          </Link>
          <ChevronRightIcon className="hidden size-4 shrink-0 text-muted-foreground 2xl:block" />
          <span className="truncate font-medium" aria-current="page">
            {form.title}
          </span>
        </nav>
        <StatusBadge status={form.status} className="ml-1 hidden shrink-0 sm:inline-flex" />
        {pending && (
          <Badge variant="outline" className="hidden border-amber-500/40 text-amber-700 xl:inline-flex dark:text-amber-300" title="People still see the last published version">
            Unpublished changes
          </Badge>
        )}
        <div className="mx-auto hidden shrink-0 xl:block">
          <FormTabs workspaceSlug={workspace.slug} formId={form.id} />
        </div>
        <div className="ml-auto flex items-center gap-1.5 xl:ml-0">
          <Tooltip>
            <TooltipTrigger asChild>
              <Button variant="ghost" size="icon-sm" aria-label="Version history" onClick={onVersions}>
                <HistoryIcon />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Version history</TooltipContent>
          </Tooltip>
          <Button variant="outline" onClick={onShare}>
            <Share2Icon data-icon="inline-start" />
            <span className="hidden sm:inline">Share</span>
          </Button>
          {!readOnly && <PublishButton />}
          <FormActionsMenu
            form={form}
            afterDelete={() => router.replace(formsPath)}
            extra={
              <>
                <DropdownMenuItem onSelect={onDetails}>
                  <InfoIcon /> Form settings
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={onPreview}>
                  <EyeIcon /> Preview
                </DropdownMenuItem>
                {!readOnly && form.status === "PUBLISHED" && (
                  <DropdownMenuItem
                    onSelect={() => unpublish.mutate(form.id, { onSuccess: () => toast.success("Form closed: it no longer accepts responses"), onError: (e) => toast.error(errorMessage(e)) })}
                  >
                    <PauseCircleIcon /> Close form
                  </DropdownMenuItem>
                )}
                <DropdownMenuSeparator />
              </>
            }
          />
        </div>
      </header>

      {/* Smaller windows: the header has no room for the sections, so they get their own row. */}
      <div className="flex shrink-0 justify-center border-b py-2 xl:hidden">
        <FormTabs workspaceSlug={workspace.slug} formId={form.id} />
      </div>

      <div className="flex shrink-0 flex-wrap items-end gap-x-6 gap-y-3 border-b px-4 py-3">
        <Meta label="Updated By">
          <UserAvatar user={{ name: form.updatedBy.name, email: form.updatedBy.name ?? "?", avatarUrl: null }} className="size-5 rounded-full text-[10px]" />
          <span className="truncate">{form.updatedBy.name ?? "Unknown"}</span>
        </Meta>
        <Meta label="Updated at">{formatDate(form.updatedAt)}</Meta>
        <Meta label="Type">
          <Badge variant="secondary" className="bg-brand/10 text-primary">
            {form.type ?? "Form"}
          </Badge>
        </Meta>
        <Meta label="Time to complete">{estimate}</Meta>
        <Meta label="Link">
          <span className="max-w-48 truncate underline underline-offset-4">{publicUrl.replace(/^https?:\/\//, "")}</span>
          <Button variant="ghost" size="icon-xs" aria-label="Copy form link" onClick={() => void copyLink()}>
            <CopyIcon />
          </Button>
        </Meta>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <Button variant="outline" onClick={onLogic}>
            <WorkflowIcon data-icon="inline-start" /> Logic
            {ruleCount > 0 && <span className="rounded-full bg-muted px-1.5 text-xs tabular-nums">{ruleCount}</span>}
            {wrongRules > 0 && <TriangleAlertIcon className="size-4 text-amber-600" aria-label={`${wrongRules} ${wrongRules === 1 ? "problem" : "problems"} in the logic`} />}
          </Button>
          <Button variant="outline" onClick={onLanguages}>
            <LanguagesIcon data-icon="inline-start" /> Languages
            {def.languages.others.length > 0 && <span className="rounded-full bg-muted px-1.5 text-xs tabular-nums">{def.languages.others.length + 1}</span>}
          </Button>
          <Button variant="outline" onClick={onDesign}>
            <PaletteIcon data-icon="inline-start" /> Design
          </Button>
          <Button variant="outline" onClick={onIntegrations}>
            <PlugIcon data-icon="inline-start" /> Integrations
          </Button>
          <Button variant="outline" asChild>
            <a href={`/print/forms/${form.id}`} target="_blank" rel="noreferrer">
              <FileTextIcon data-icon="inline-start" /> PDF Preview
            </a>
          </Button>
          <Button variant="outline" onClick={onPreview}>
            <EyeIcon data-icon="inline-start" /> Preview Form
          </Button>
          <Button variant="outline" size="icon" aria-label="Form settings" onClick={onDetails}>
            <SettingsIcon />
          </Button>
        </div>
      </div>

      {(formIssues || logicIssueCount > 0) && (
        <div role="alert" className="flex flex-wrap items-center gap-x-3 border-b bg-destructive/5 px-4 py-2 text-sm text-destructive">
          {formIssues && <span>{formIssues.join(" · ")}</span>}
          {logicIssueCount > 0 && (
            <Button variant="link" size="sm" className="h-auto p-0 text-destructive" onClick={onLogic}>
              {logicIssueCount === 1 ? "One problem" : `${logicIssueCount} problems`} in the logic: open it to fix
            </Button>
          )}
        </div>
      )}
    </>
  )
}
