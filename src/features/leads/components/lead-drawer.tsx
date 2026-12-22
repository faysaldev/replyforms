"use client"

import { PencilIcon, Trash2Icon } from "lucide-react"
import Link from "next/link"
import { useState } from "react"
import { toast } from "sonner"
import { ConfirmDialog } from "@/components/app/confirm-dialog"
import { SubmitButton } from "@/components/app/submit-button"
import { TagChip, TagInput } from "@/components/app/tag-input"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { Skeleton } from "@/components/ui/skeleton"
import { Textarea } from "@/components/ui/textarea"
import { AssigneeSelect } from "@/features/responses/components/assignee"
import { StageLabel } from "@/features/responses/components/stage"
import { TasksPanel } from "@/features/tasks/components/tasks-panel"
import { useWorkspace } from "@/features/workspaces/context"
import { errorMessage } from "@/lib/api/errors"
import { formatDate, formatDateTime, formatRelative } from "@/lib/format"
import { workspacePath } from "@/lib/navigation"
import { useDeleteLead, useLead, useLeadNotes, useLeadTags, useUpdateLead, type LeadChange } from "../api"
import { leadName, leadStageOf, type LeadDetail, type LeadEvent } from "../types"
import { cleaned, LeadDetailsForm } from "./lead-details-form"
import { LeadStageSelect } from "./lead-stage"

const onError = (e: unknown) => toast.error(errorMessage(e))
const text = (v: unknown) => (typeof v === "string" ? v : "")

function eventText({ type, data, actor }: LeadEvent): string {
  const by = actor ? ` by ${actor}` : ""
  switch (type) {
    case "created":
      return `Added${by || " from a response"}`
    case "response":
      return `Answered “${text(data.formTitle)}”${data.name ? ` as “${text(data.name)}”` : ""}`
    case "stage":
      return `Moved from ${leadStageOf(text(data.from)).label} to ${leadStageOf(text(data.to)).label}${by || " by an automation"}`
    case "owner":
      return data.to ? `Given to ${text(data.to)}${by}` : `Owner removed${by}`
    case "task_done":
      return `Task done${by}: ${text(data.title)}`
    case "note":
      return actor ?? "Former member"
  }
}

function Timeline({ leadId, name, events }: { leadId: string; name: string | null; events: LeadEvent[] }) {
  const { can } = useWorkspace()
  const notes = useLeadNotes(leadId)
  const update = useUpdateLead()
  // Only the newest answer can offer another name, and only while it still differs.
  const newest = events.find((e) => e.type === "response")
  const otherName = newest && text(newest.data.name) !== name ? text(newest.data.name) : ""
  const [draft, setDraft] = useState("")
  const save = () => draft.trim() && !notes.add.isPending && notes.add.mutate(draft.trim(), { onSuccess: () => setDraft(""), onError })
  return (
    <section aria-labelledby="lead-timeline" className="flex flex-col gap-3">
      <h3 id="lead-timeline" className="text-sm font-semibold">
        Notes and history
      </h3>
      {can("REVIEWER") && (
        <form
          className="flex flex-col gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            save()
          }}
        >
          <Textarea
            rows={2}
            maxLength={5000}
            aria-label="Write a note"
            placeholder="Write a note for your team"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
                e.preventDefault()
                save()
              }
            }}
          />
          {draft.trim() && (
            <SubmitButton size="sm" className="self-end" pending={notes.add.isPending}>
              Add note
            </SubmitButton>
          )}
        </form>
      )}
      <ol className="flex flex-col gap-3">
        {events.map((e) => (
          <li key={e.id} className="flex gap-3 text-sm">
            <span className={`mt-1.5 size-2 shrink-0 rounded-full ${e.type === "note" ? "bg-primary" : "bg-muted-foreground/40"}`} aria-hidden />
            <div className="min-w-0 flex-1">
              <p className={e.type === "note" ? "text-xs font-medium" : "break-words"}>{eventText(e)}</p>
              {e.type === "note" && <p className="break-words whitespace-pre-line">{text(e.data.body)}</p>}
              {e === newest && otherName && can("EDITOR") && (
                <Button variant="outline" size="xs" className="my-1 flex" disabled={update.isPending} onClick={() => update.mutate({ id: leadId, name: otherName }, { onSuccess: () => toast.success("Name updated"), onError })}>
                  Use this name
                </Button>
              )}
              <time dateTime={e.createdAt} title={formatDateTime(e.createdAt)} className="text-xs text-muted-foreground">
                {formatRelative(e.createdAt)}
              </time>
            </div>
            {e.canDelete && can("REVIEWER") && (
              <Button variant="ghost" size="icon-xs" aria-label="Delete note" disabled={notes.remove.isPending} onClick={() => notes.remove.mutate(e.id, { onError })}>
                <Trash2Icon />
              </Button>
            )}
          </li>
        ))}
      </ol>
    </section>
  )
}

function Body({ detail: { lead, responses, timeline } }: { detail: LeadDetail }) {
  const { workspace, can } = useWorkspace()
  const update = useUpdateLead()
  const known = useLeadTags().data ?? []
  const [editing, setEditing] = useState(false)
  const readOnly = !can("REVIEWER")
  const change = (c: LeadChange) => update.mutate({ id: lead.id, ...c }, { onError })
  const label = "pt-1.5 text-xs font-medium text-muted-foreground"

  return (
    <>
      <section aria-label="Follow-up" className="grid grid-cols-[6.5rem_1fr] items-start gap-x-3 gap-y-2.5 border-b bg-muted/30 px-5 py-4">
        <label htmlFor="lead-stage" className={label}>
          Stage
        </label>
        <LeadStageSelect id="lead-stage" value={lead.stage} disabled={readOnly} onChange={(stage) => stage && change({ stage })} />
        <label htmlFor="lead-owner" className={label}>
          Owner
        </label>
        <AssigneeSelect id="lead-owner" label="Owner" value={lead.owner} disabled={readOnly} onChange={(p) => change({ ownerId: p?.id ?? null })} />
        <label htmlFor="lead-tags" className={label}>
          Tags
        </label>
        {readOnly ? (
          <span className="flex flex-wrap gap-1 pt-1">
            {lead.tags.length ? lead.tags.map((t) => <TagChip key={t} tag={t} />) : <span className="text-sm text-muted-foreground">None</span>}
          </span>
        ) : (
          <TagInput id="lead-tags" label="Tags" value={lead.tags} suggestions={known} onChange={(tags) => change({ tags })} />
        )}
      </section>

      <div className="flex flex-col gap-6 px-5 py-4">
        <section aria-labelledby="lead-details" className="flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h3 id="lead-details" className="text-sm font-semibold">
              Details
            </h3>
            {can("EDITOR") && !editing && (
              <Button variant="ghost" size="sm" onClick={() => setEditing(true)}>
                <PencilIcon data-icon="inline-start" /> Edit
              </Button>
            )}
          </div>
          {editing ? (
            <LeadDetailsForm
              initial={lead}
              action="Save"
              pending={update.isPending}
              onCancel={() => setEditing(false)}
              onSave={(d, failed) => update.mutate({ id: lead.id, ...cleaned(d) }, { onSuccess: () => setEditing(false), onError: failed })}
            />
          ) : (
            <dl className="grid grid-cols-[6.5rem_1fr] gap-x-3 gap-y-2 text-sm">
              <dt className="text-muted-foreground">Email</dt>
              <dd className="break-all">
                {lead.email ? (
                  <a href={`mailto:${lead.email}`} className="underline-offset-4 hover:underline">
                    {lead.email}
                  </a>
                ) : (
                  "—"
                )}
              </dd>
              <dt className="text-muted-foreground">Phone</dt>
              <dd>
                {lead.phone ? (
                  <a href={`tel:${lead.phone}`} className="underline-offset-4 hover:underline">
                    {lead.phone}
                  </a>
                ) : (
                  "—"
                )}
              </dd>
              <dt className="text-muted-foreground">Company</dt>
              <dd className="break-words">{lead.company ?? "—"}</dd>
            </dl>
          )}
        </section>
        <Separator />
        <TasksPanel leadId={lead.id} />
        <Separator />
        <section aria-labelledby="lead-responses" className="flex flex-col gap-2">
          <h3 id="lead-responses" className="text-sm font-semibold">
            Responses
          </h3>
          {responses.length === 0 && <p className="text-sm text-muted-foreground">None you can open.</p>}
          <ul className="flex flex-col divide-y rounded-lg border empty:hidden">
            {responses.map((r) => (
              <li key={r.id}>
                <Link href={workspacePath(workspace.slug, `/forms/${r.formId}/responses?response=${r.id}`)} className="flex items-center gap-3 px-3 py-2 text-sm hover:bg-muted/50">
                  <span className="min-w-0 flex-1 truncate">{r.formTitle}</span>
                  <StageLabel stage={r.stage} className="text-xs text-muted-foreground" />
                  <span className="text-xs text-muted-foreground">{formatDate(r.createdAt)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
        <Separator />
        <Timeline leadId={lead.id} name={lead.name} events={timeline} />
      </div>
    </>
  )
}

/** One contact: where they stand, details, tasks, responses, notes and history. */
export function LeadDrawer({ leadId, onClose }: { leadId: string | null; onClose: () => void }) {
  const { can } = useWorkspace()
  const detail = useLead(leadId)
  const remove = useDeleteLead()
  const [confirming, setConfirming] = useState(false)
  const lead = detail.data?.lead
  return (
    <Sheet open={leadId !== null} onOpenChange={(open) => !open && onClose()}>
      <SheetContent className="flex w-full flex-col gap-0 p-0 sm:max-w-xl">
        <SheetHeader className="border-b px-5 py-4">
          <SheetTitle className="pr-8 break-words">{lead ? leadName(lead) : "Contact"}</SheetTitle>
          <SheetDescription>
            {lead ? `Added ${formatDate(lead.createdAt)} · last active ${formatRelative(lead.lastActiveAt)}` : detail.isError ? "Not available" : "Loading…"}
          </SheetDescription>
        </SheetHeader>
        <div className="min-h-0 flex-1 overflow-y-auto">
          {detail.isError ? (
            <p className="p-5 text-sm text-destructive">{errorMessage(detail.error)}</p>
          ) : detail.data ? (
            <Body key={detail.data.lead.id} detail={detail.data} />
          ) : (
            <Skeleton className="m-5 h-48" />
          )}
        </div>
        {lead && can("EDITOR") && (
          <div className="flex justify-end border-t px-5 py-3">
            <Button variant="outline" size="sm" className="text-destructive hover:text-destructive" onClick={() => setConfirming(true)}>
              <Trash2Icon data-icon="inline-start" /> Delete contact
            </Button>
            <ConfirmDialog
              open={confirming}
              onOpenChange={setConfirming}
              title={`Delete ${leadName(lead)}?`}
              description="Removes the contact with its notes and history. Their responses and tasks stay."
              action="Delete contact"
              pending={remove.isPending}
              onConfirm={() =>
                remove.mutate(lead.id, {
                  onSuccess: () => {
                    setConfirming(false)
                    toast.success("Contact deleted")
                    onClose()
                  },
                  onError,
                })
              }
            />
          </div>
        )}
      </SheetContent>
    </Sheet>
  )
}
