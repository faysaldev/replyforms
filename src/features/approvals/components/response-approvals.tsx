"use client"

import { StampIcon } from "lucide-react"
import { toast } from "sonner"
import { SubmitButton } from "@/components/app/submit-button"
import { useWorkspace } from "@/features/workspaces/context"
import { errorMessage } from "@/lib/api/errors"
import { useApprovalFlow, useResponseApprovals, useStartApproval } from "../api"
import { ApprovalCard } from "./approval-card"

/** Shown on a response when its form uses approvals, or once did. */
export function ResponseApprovals({ formId, submissionId }: { formId: string; submissionId: string }) {
  const { can } = useWorkspace()
  const flow = useApprovalFlow(formId).data
  const approvals = useResponseApprovals(submissionId).data ?? []
  const start = useStartApproval(submissionId)
  const canStart = Boolean(flow?.enabled) && can("REVIEWER") && approvals[0]?.status !== "pending"
  if (approvals.length === 0 && !canStart) return null
  return (
    <section aria-labelledby="response-approvals" className="flex flex-col gap-2">
      <div className="flex min-h-8 items-center justify-between">
        <h3 id="response-approvals" className="text-sm font-semibold">
          Approval
        </h3>
        {canStart && (
          <SubmitButton
            type="button"
            variant="ghost"
            size="sm"
            pending={start.isPending}
            onClick={() => start.mutate(undefined, { onSuccess: () => toast.success("Sent for approval"), onError: (e) => toast.error(errorMessage(e)) })}
          >
            <StampIcon data-icon="inline-start" /> {approvals.length ? "Ask again" : "Ask for approval"}
          </SubmitButton>
        )}
      </div>
      {approvals.map((a) => (
        <ApprovalCard key={a.id} approval={a} />
      ))}
    </section>
  )
}
