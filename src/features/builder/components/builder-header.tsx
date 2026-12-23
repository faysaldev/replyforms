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
  LanguagesIcon,
  PanelLeftIcon,
  PanelRightIcon,
  PauseCircleIcon,
  PaletteIcon,
  PlugIcon,
  SettingsIcon,
  Share2Icon,
  TriangleAlertIcon,
  UsersIcon,
  WorkflowIcon,
  SparklesIcon,
  type LucideIcon,
} from "lucide-react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useEffect, useMemo } from "react"
import { toast } from "sonner"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { DropdownMenuItem, DropdownMenuSeparator } from "@/components/ui/dropdown-menu"
import { Spinner } from "@/components/ui/spinner"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { usePublishForm, useUnarchiveForm, useUnpublishForm } from "@/features/forms/api"
import { FormActionsMenu } from "@/features/forms/components/form-actions-menu"
import { FormTabs } from "@/features/forms/components/form-tabs"
import { StatusBadge } from "@/features/forms/components/status-badge"
import { formsListPath } from "@/features/forms/list-address"
import { useWorkspace } from "@/features/workspaces/context"
import { ApiError, errorMessage } from "@/lib/api/errors"
import { formatDateTime, formatRelative } from "@/lib/format"
import { cn } from "@/lib/utils"
import { useBuilderContext } from "../context"
import { estimateSeconds, formatDuration } from "../lib/estimate"
import { logicIssues } from "@/features/logic/validate"
import { scrollToElement } from "@/lib/motion"
import { formProblems } from "../lib/issues"
import { isDirty, useBuilder, useBuilderStoreApi } from "../store"

/** A side panel that folds away. */
interface Panel {
  open: boolean
  toggle: () => void
}

function PanelToggle({ side, open, toggle }: Panel & { side: "left" | "right" }) {
  const Icon = side === "left" ? PanelLeftIcon : PanelRightIcon
  const label = `${open ? "Hide" : "Show"} ${side === "left" ? "elements" : "field settings"}`
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button variant="ghost" size="icon-sm" aria-label={label} aria-expanded={open} onClick={toggle} className={cn(!open && "text-primary")}>
          <Icon />
        </Button>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  )
}

function Tool({ icon: Icon, label, count = 0, warning, onClick }: { icon: LucideIcon; label: string; count?: number; warning?: string; onClick: () => void }) {
  return (
    <Button variant="ghost" size="sm" title={label} onClick={onClick}>
      <Icon data-icon="inline-start" />
      <span className="sr-only @3xl/tools:not-sr-only">{label}</span>
      {count > 0 && <span className="rounded-full bg-muted px-1.5 text-xs tabular-nums">{` ${count}`}</span>}
      {warning && <TriangleAlertIcon className="size-4 text-amber-600" aria-label={warning} />}
    </Button>
  )
}

/** Maps server publish issues (`fields.<id>.<prop>`, `pages.<id>`, `fields`) onto fields. */
function issuesByField(error: ApiError): Record<string, string[]> {
  const out: Record<string, string[]> = {}
  for (const d of error.details) {
    const [root, id] = d.path.split(".")
    const key = root === "fields" && id ? id : root === "logic" && id ? `logic:${id}` : root === "pages" && id ? `page:${id}` : root === "fields" || root === "settings" ? root : "form"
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
  const publish = usePublishForm(form.id)
  // Problems with the settings are solved there, not on the canvas.
  useEffect(() => store.getState().clearIssue("settings"), [store, form.settings])
  const unarchive = useUnarchiveForm()
  const live = form.status === "PUBLISHED"
  const pending = usePendingChanges()

  if (form.status === "ARCHIVED") {
    return (
      <Button
        variant="outline"
        disabled={unarchive.isPending}
        onClick={() => unarchive.mutate(form.id, { onSuccess: () => toast.success("Form unarchived"), onError: (e) => toast.error(errorMessage(e)) })}
      >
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
    publish.mutate(undefined, {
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
      <span>Publish{form.publishedVersion !== null && <span className="max-sm:hidden"> changes</span>}</span>
    </Button>
  )
}

interface BuilderHeaderProps {
  /** Left out where the panel is a drawer. */
  left?: Panel
  right?: Panel
  onPreview: () => void
  onVersions: () => void
  onAccess: () => void
  onDetails: () => void
  onShare: () => void
  onLogic: () => void
  onLanguages: () => void
  onDesign: () => void
  onIntegrations: () => void
}

export function BuilderHeader({ left, right, onPreview, onVersions, onAccess, onDetails, onShare, onLogic, onLanguages, onDesign, onIntegrations }: BuilderHeaderProps) {
  const { form, readOnly } = useBuilderContext()
  const { workspace } = useWorkspace()
  const router = useRouter()
  const def = useBuilder((s) => s.def)
  const issues = useBuilder((s) => s.issues)
  const formIssues = useMemo(() => formProblems(issues, def), [issues, def])
  const logicIssueCount = useBuilder((s) => Object.keys(s.issues).filter((k) => k.startsWith("logic:")).length)
  const ruleCount = useBuilder((s) => s.def.logic.length + s.def.variables.length + s.def.endings.length)
  const wrongRules = useMemo(() => Object.keys(logicIssues(def)).length, [def])
  const pending = usePendingChanges()
  const unpublish = useUnpublishForm()
  const estimate = useMemo(() => formatDuration(estimateSeconds(def)), [def])
  const formsPath = formsListPath(workspace.slug, form.folderId)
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
          <Tooltip>
            <TooltipTrigger asChild>
              <Button variant="ghost" size="icon-sm" className="max-sm:hidden" aria-label="Team access" onClick={onAccess}>
                <UsersIcon />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Team access: who can open and edit this form</TooltipContent>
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
                <DropdownMenuItem onSelect={() => void copyLink()}>
                  <CopyIcon /> Copy form link
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <a href={`/print/forms/${form.id}`} target="_blank" rel="noreferrer">
                    <FileTextIcon /> PDF preview
                  </a>
                </DropdownMenuItem>
                {!readOnly && form.status === "PUBLISHED" && (
                  <DropdownMenuItem
                    onSelect={() =>
                      unpublish.mutate(form.id, { onSuccess: () => toast.success("Form closed: it no longer accepts responses"), onError: (e) => toast.error(errorMessage(e)) })
                    }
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
      <div className="flex shrink-0 justify-center border-b px-2 py-1.5 xl:hidden">
        <FormTabs workspaceSlug={workspace.slug} formId={form.id} />
      </div>

      {/* One row of tools. Without room for their names they keep the icon, and the name stays for screen readers and as a hint. */}
      <div className="@container/tools shrink-0 border-b">
        <div className="flex h-12 items-center gap-1 px-2 md:px-3">
          {left && <PanelToggle side="left" {...left} />}
          <p className="hidden min-w-0 flex-1 items-center gap-1.5 truncate text-sm text-muted-foreground @5xl/tools:flex">
            <span className="truncate" title={`${formatDateTime(form.updatedAt)}${form.updatedBy.name ? ` by ${form.updatedBy.name}` : ""}`}>
              {form.type ?? "Form"} · {estimate} to complete · changed {formatRelative(form.updatedAt)}
              {form.updatedBy.name && ` by ${form.updatedBy.name}`}
            </span>
          </p>
          <div className="ml-auto flex items-center gap-0.5 max-md:mx-auto max-md:w-full max-md:justify-between">
            <Tool
              icon={WorkflowIcon}
              label="Logic"
              onClick={onLogic}
              count={ruleCount}
              warning={wrongRules > 0 ? `${wrongRules} ${wrongRules === 1 ? "problem" : "problems"} in the logic` : undefined}
            />
            <Tool icon={LanguagesIcon} label="Languages" onClick={onLanguages} count={def.languages.others.length && def.languages.others.length + 1} />
            <Tool icon={PaletteIcon} label="Design" onClick={onDesign} />
            <Tool icon={PlugIcon} label="Integrations" onClick={onIntegrations} />
            <Tool icon={EyeIcon} label="Preview" onClick={onPreview} />
            <Tool icon={SettingsIcon} label="Settings" onClick={onDetails} />
          </div>
          {right && <PanelToggle side="right" {...right} />}
        </div>
      </div>

      {(formIssues.length > 0 || logicIssueCount > 0) && (
        <div role="alert" className="flex flex-wrap items-center gap-x-3 border-b bg-destructive/5 px-4 py-2 text-sm text-destructive">
          {formIssues.length > 0 && <span>{formIssues.join(" · ")}</span>}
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
