"use client"

import { CheckIcon, XIcon } from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"
import { SubmitButton } from "@/components/app/submit-button"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Field, FieldLabel } from "@/components/ui/field"
import { Textarea } from "@/components/ui/textarea"
import { errorMessage } from "@/lib/api/errors"
import { useDecideMany, type Decision } from "../api"

/** The server takes this many at once. */
export const MAX_DECIDE = 50

const responses = (n: number) => (n === 1 ? "1 response" : `${n} responses`)

/** Approve or reject everything that is ticked, after one look at what that means. */
export function DecideMany({ ids, onDone }: { ids: string[]; onDone: () => void }) {
  const decide = useDecideMany()
  const [decision, setDecision] = useState<Decision | null>(null)
  const [comment, setComment] = useState("")
  const verb = decision === "rejected" ? "Reject" : "Approve"
  const send = () =>
    decision &&
    decide.mutate(
      { ids, decision, comment: comment.trim() },
      {
        onSuccess: ({ decided, skipped }) => {
          if (decided) toast.success(`${responses(decided)} ${decision}`)
          if (skipped.length) toast.warning(`${responses(skipped.length)} skipped`, { description: skipped[0]!.reason })
          setDecision(null)
          setComment("")
          onDone()
        },
        onError: (e) => toast.error(errorMessage(e)),
      },
    )
  return (
    <div className="flex flex-wrap items-center gap-2 border-b bg-muted/50 px-4 py-2 text-sm" role="region" aria-label="Decide on the ticked responses">
      <span className="mr-auto font-medium">{ids.length} selected</span>
      <Button size="sm" onClick={() => setDecision("approved")}>
        <CheckIcon data-icon="inline-start" /> Approve
      </Button>
      <Button size="sm" variant="outline" onClick={() => setDecision("rejected")}>
        <XIcon data-icon="inline-start" /> Reject
      </Button>
      <Button size="sm" variant="ghost" onClick={onDone}>
        Clear
      </Button>
      <Dialog open={decision !== null} onOpenChange={(open) => !open && !decide.isPending && setDecision(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {verb} {responses(ids.length)}?
            </DialogTitle>
            <DialogDescription>Your answer can&apos;t be changed afterwards. The comment is stored with every one of them.</DialogDescription>
          </DialogHeader>
          <Field>
            <FieldLabel htmlFor="decide-comment">Comment (optional)</FieldLabel>
            <Textarea id="decide-comment" rows={3} maxLength={2000} value={comment} onChange={(e) => setComment(e.target.value)} />
          </Field>
          <DialogFooter>
            <Button variant="outline" disabled={decide.isPending} onClick={() => setDecision(null)}>
              Cancel
            </Button>
            <SubmitButton type="button" variant={decision === "rejected" ? "destructive" : "default"} pending={decide.isPending} onClick={send}>
              {verb}
            </SubmitButton>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
