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
  PauseCircleIcon,
  SettingsIcon,
  Share2Icon,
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
import { StatusBadge } from "@/features/forms/components/status-badge"
import { useWorkspace } from "@/features/workspaces/context"
import { ApiError, errorMessage } from "@/lib/api/errors"
import { formatDate } from "@/lib/format"
import { workspacePath } from "@/lib/navigation"
import { useBuilderContext } from "../context"
import { estimateSeconds, formatDuration } from "../lib/estimate"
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
    const key = root === "fields" && id ? id : "form"
    ;(out[key] ??= []).push(d.message)
  }
  return out
}

function PublishButton() {
  const { form, flush } = useBuilderContext()
  const store = useBuilderStoreApi()
  const dirty = useBuilder(isDirty)
  const publish = usePublishForm()
  const unarchive = useUnarchiveForm()
  const live = form.status === "PUBLISHED"
  const pending = live && (form.hasUnpublishedChanges || dirty)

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
          const first = Object.keys(issues).find((k) => k !== "form")
          if (first) {
            store.getState().select(first)
            document.getElementById(`field-${first}`)?.scrollIntoView({ block: "center", behavior: "smooth" })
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
    <Button onClick={() => void onPublish()} disabled={publish.isPending}>
      {publish.isPending ? <Spinner data-icon="inline-start" /> : <SparklesIcon data-icon="inline-start" />}
      {form.publishedVersion ? "Publish changes" : "Publish"}
    </Button>
  )
}

export function BuilderHeader({ onPreview, onVersions, onDetails, onShare }: { onPreview: () => void; onVersions: () => void; onDetails: () => void; onShare: () => void }) {
  const { form, readOnly } = useBuilderContext()
  const { workspace } = useWorkspace()
  const router = useRouter()
  const def = useBuilder((s) => s.def)
  const formIssues = useBuilder((s) => s.issues.form)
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
        <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-1.5 text-sm">
          <Link href={formsPath} className="hidden text-muted-foreground hover:text-foreground sm:inline">
            Form Builder
          </Link>
          <ChevronRightIcon className="hidden size-4 text-muted-foreground sm:block" />
          <span className="truncate font-medium" aria-current="page">
            {form.title}
          </span>
        </nav>
        <StatusBadge status={form.status} className="ml-1 hidden sm:inline-flex" />
        <div className="ml-auto flex items-center gap-1.5">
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

      <div className="flex shrink-0 flex-wrap items-end gap-x-6 gap-y-3 border-b px-4 py-3">
        <Meta label="Updated By">
          <UserAvatar user={{ name: form.updatedBy.name, email: form.updatedBy.name ?? "?", avatarUrl: null }} className="size-5 rounded-full text-[10px]" />
          <span className="truncate">{form.updatedBy.name ?? "Unknown"}</span>
        </Meta>
        <Meta label="Updated at">{formatDate(form.updatedAt)}</Meta>
        <Meta label="Type">
          <Badge variant="secondary" className="bg-indigo-50 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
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
        <div className="ml-auto flex items-center gap-2">
          <Tooltip>
            <TooltipTrigger asChild>
              {/* span: disabled buttons don't fire pointer events, the tooltip needs a live trigger */}
              <span tabIndex={0}>
                <Button variant="outline" disabled>
                  <FileTextIcon data-icon="inline-start" /> PDF Preview
                </Button>
              </span>
            </TooltipTrigger>
            <TooltipContent>PDF export arrives with responses (Phase 4)</TooltipContent>
          </Tooltip>
          <Button variant="outline" onClick={onPreview}>
            <EyeIcon data-icon="inline-start" /> Preview Form
          </Button>
          <Button variant="outline" size="icon" aria-label="Form settings" onClick={onDetails}>
            <SettingsIcon />
          </Button>
        </div>
      </div>

      {formIssues && (
        <div role="alert" className="border-b bg-destructive/5 px-4 py-2 text-sm text-destructive">
          {formIssues.join(" · ")}
        </div>
      )}
    </>
  )
}
