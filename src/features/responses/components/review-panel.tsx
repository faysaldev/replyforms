"use client"

import { toast } from "sonner"
import { TagChip, TagInput } from "@/components/app/tag-input"
import { useWorkspace } from "@/features/workspaces/context"
import { errorMessage } from "@/lib/api/errors"
import { useResponseTags, useReview, type ReviewChange } from "../review"
import type { Submission } from "../types"
import { AssigneeSelect } from "./assignee"
import { StageSelect } from "./stage"

/** Stage, assignee and tags at the top of an open response. Every change saves by itself. */
export function ReviewPanel({ formId, submission: s }: { formId: string; submission: Submission }) {
  const { can } = useWorkspace()
  const review = useReview(formId)
  const known = useResponseTags(formId).data?.map((t) => t.tag) ?? []
  const readOnly = !can("REVIEWER")
  const change = (c: ReviewChange) => review.mutate({ id: s.id, change: c }, { onError: (e) => toast.error(errorMessage(e)) })
  const label = "pt-1.5 text-xs font-medium text-muted-foreground"

  return (
    <section aria-label="Follow-up" className="grid grid-cols-[6.5rem_1fr] items-start gap-x-3 gap-y-2.5 border-b bg-muted/30 px-5 py-4">
      <label htmlFor="review-stage" className={label}>
        Stage
      </label>
      <StageSelect id="review-stage" value={s.stage} disabled={readOnly} onChange={(stage) => change({ stage })} />
      <label htmlFor="review-assignee" className={label}>
        Assigned to
      </label>
      <AssigneeSelect id="review-assignee" value={s.assignee} disabled={readOnly} onChange={(assignee) => change({ assignee })} />
      <label htmlFor="review-tags" className={label}>
        Tags
      </label>
      {readOnly ? (
        <span className="flex flex-wrap gap-1 pt-1">
          {s.tags.length ? s.tags.map((t) => <TagChip key={t} tag={t} />) : <span className="text-sm text-muted-foreground">None</span>}
        </span>
      ) : (
        <TagInput id="review-tags" label="Tags" value={s.tags} suggestions={known} onChange={(tags) => change({ tags })} />
      )}
    </section>
  )
}
