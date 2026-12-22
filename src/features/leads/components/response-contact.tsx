"use client"

import { ContactIcon, UserPlusIcon } from "lucide-react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useState } from "react"
import { toast } from "sonner"
import { SubmitButton } from "@/components/app/submit-button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import type { Submission } from "@/features/responses/types"
import { useWorkspace } from "@/features/workspaces/context"
import { ApiError, errorMessage } from "@/lib/api/errors"
import { workspacePath } from "@/lib/navigation"
import { useLead, useLeadFromResponse } from "../api"
import { leadName } from "../types"
import { cleaned, LeadDetailsForm } from "./lead-details-form"
import { LeadStageLabel } from "./lead-stage"

/** Who sent this response: their contact, or a way to make one. */
export function ResponseContact({ submission: s }: { submission: Submission }) {
  const { workspace, can } = useWorkspace()
  const router = useRouter()
  const lead = useLead(s.leadId).data?.lead
  const add = useLeadFromResponse(s.id)
  const [asking, setAsking] = useState(false)
  const open = (id: string) => router.push(workspacePath(workspace.slug, `/leads?contact=${id}`))
  const added = (l: { id: string }) => {
    setAsking(false)
    toast.success("Added to contacts", { action: { label: "Open", onClick: () => open(l.id) } })
  }

  if (s.leadId) {
    return (
      <div className="flex items-center gap-2 border-b px-5 py-2.5 text-sm">
        <ContactIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
        <Link href={workspacePath(workspace.slug, `/leads?contact=${s.leadId}`)} className="min-w-0 truncate font-medium underline-offset-4 hover:underline">
          {lead ? leadName(lead) : "Open contact"}
        </Link>
        {lead && (
          <span className="ml-auto text-xs text-muted-foreground">
            <LeadStageLabel stage={lead.stage} />
          </span>
        )}
      </div>
    )
  }
  if (!can("EDITOR") || s.status !== "COMPLETE") return null
  return (
    <div className="border-b px-3 py-1.5">
      <SubmitButton
        type="button"
        variant="ghost"
        size="sm"
        pending={add.isPending && !asking}
        // Answers saved to contact details are used by themselves; without any we have to ask.
        onClick={() => add.mutate({}, { onSuccess: added, onError: (e) => (e instanceof ApiError && e.status === 422 ? setAsking(true) : toast.error(errorMessage(e))) })}
      >
        <UserPlusIcon data-icon="inline-start" /> Add to contacts
      </SubmitButton>
      <Dialog open={asking} onOpenChange={setAsking}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Add to contacts</DialogTitle>
            <DialogDescription>Who sent this response? To fill this in by itself next time, set “Save to contact as” on the form&apos;s questions.</DialogDescription>
          </DialogHeader>
          <LeadDetailsForm
            action="Add contact"
            pending={add.isPending}
            onSave={(d, failed) => add.mutate(Object.fromEntries(Object.entries(cleaned(d)).filter(([, v]) => v !== null)), { onSuccess: added, onError: failed })}
          />
        </DialogContent>
      </Dialog>
    </div>
  )
}
