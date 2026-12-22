"use client"

import { BellRingIcon, CheckCircle2Icon, CircleDashedIcon, ClockIcon, XCircleIcon } from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { useWorkspace } from "@/features/workspaces/context"
import { errorMessage } from "@/lib/api/errors"
import { formatRelative } from "@/lib/format"
import { cn } from "@/lib/utils"
import { useApprovalActions, type Approval } from "../api"
import { DecisionForm } from "./decision-form"

export const APPROVAL_STATUS = {
  pending: { label: "Waiting", variant: "outline" },
  approved: { label: "Approved", variant: "secondary" },
  rejected: { label: "Rejected", variant: "destructive" },
  cancelled: { label: "Stopped", variant: "outline" },
} as const

const onError = (e: unknown) => toast.error(errorMessage(e))

function Step({ approval: a, index }: { approval: Approval; index: number }) {
  const step = a.steps[index]!
  const requests = a.requests.filter((r) => r.step === index)
  const rejected = requests.some((r) => r.decision === "rejected")
  const current = a.status === "pending" && index === a.step
  const done = index < a.step || a.status === "approved"
  const Icon = rejected ? XCircleIcon : done ? CheckCircle2Icon : current ? ClockIcon : CircleDashedIcon
  return (
    <li className="flex gap-2.5 text-sm">
      <Icon className={cn("mt-0.5 size-4 shrink-0 text-muted-foreground", rejected ? "text-destructive" : done ? "text-emerald-600" : current && "text-amber-600")} aria-hidden />
      <div className="min-w-0 flex-1">
        <p className={cn(!current && !done && !rejected && "text-muted-foreground")}>
          {step.name}
          <span className="sr-only">: {rejected ? "rejected" : done ? "approved" : current ? "waiting" : "not started"}</span>
          {requests.length > 1 && <span className="text-xs text-muted-foreground"> · {step.rule === "all" ? "everyone has to approve" : "one answer is enough"}</span>}
        </p>
        <ul className="text-xs text-muted-foreground">
          {requests.map((r) => (
            <li key={r.id} className="break-words">
              {r.user?.name || r.email}
              {r.decision ? `: ${r.decision}${r.decidedAt ? ` ${formatRelative(r.decidedAt)}` : ""}` : current ? ": waiting" : ""}
              {r.comment && <span className="block whitespace-pre-line text-foreground">“{r.comment}”</span>}
            </li>
          ))}
        </ul>
      </div>
    </li>
  )
}

const FIRST_ANSWERS = 6

/** What was answered: the first few, the rest on request. */
function Answers({ approval: a }: { approval: Approval }) {
  const [all, setAll] = useState(false)
  const shown = all ? a.answers : a.answers.slice(0, FIRST_ANSWERS)
  if (a.answers.length === 0 && !a.total) return null
  return (
    <div className="flex flex-col items-start gap-2 rounded-lg bg-muted/50 p-3">
      <dl className="grid w-full gap-x-4 gap-y-2 sm:grid-cols-2">
        {shown.map((x, i) => (
          <div key={i} className="min-w-0">
            <dt className="text-xs break-words text-muted-foreground">{x.label}</dt>
            <dd className={cn("text-sm break-words whitespace-pre-line", !all && "line-clamp-2")}>{x.value}</dd>
          </div>
        ))}
        {a.total && (
          <div className="min-w-0">
            <dt className="text-xs text-muted-foreground">Total</dt>
            <dd className="text-sm font-semibold tabular-nums">{a.total}</dd>
          </div>
        )}
      </dl>
      {a.answers.length > FIRST_ANSWERS && (
        <Button variant="link" size="sm" className="h-auto p-0" aria-expanded={all} onClick={() => setAll(!all)}>
          {all ? "Show less" : `Show all ${a.answers.length} answers`}
        </Button>
      )}
    </div>
  )
}

/** How one approval stands, and what can be done about it. `answers`: also says what was answered, away from the response. */
export function ApprovalDetails({ approval: a, answers = false }: { approval: Approval; answers?: boolean }) {
  const { can } = useWorkspace()
  const { decide, cancel, remind } = useApprovalActions(a.id)
  return (
    <div className="flex flex-col gap-3">
      {answers && <Answers approval={a} />}
      <ol className="flex flex-col gap-2">
        {a.steps.map((_, i) => (
          <Step key={i} approval={a} index={i} />
        ))}
      </ol>
      {a.waitingForMe && (
        <div className="border-t pt-3">
          <DecisionForm
            pending={decide.isPending ? decide.variables.decision : null}
            onDecide={(decision, comment) => decide.mutate({ decision, comment }, { onSuccess: () => toast.success(decision === "approved" ? "Approved" : "Rejected"), onError })}
          />
        </div>
      )}
      {a.status === "pending" && a.canOpen && can("EDITOR") && (
        <div className="flex gap-1">
          <Button
            variant="ghost"
            size="sm"
            disabled={remind.isPending}
            onClick={() => remind.mutate(undefined, { onSuccess: ({ sent }) => toast.success(sent === 1 ? "Reminder sent" : `${sent} reminders sent`), onError })}
          >
            <BellRingIcon data-icon="inline-start" /> Remind
          </Button>
          <Button variant="ghost" size="sm" disabled={cancel.isPending} onClick={() => cancel.mutate(undefined, { onSuccess: () => toast.success("Approval stopped"), onError })}>
            Stop
          </Button>
        </div>
      )}
    </div>
  )
}

/** An approval next to the response it is about. */
export function ApprovalCard({ approval: a }: { approval: Approval }) {
  const { label, variant } = APPROVAL_STATUS[a.status]
  return (
    <div className="flex flex-col gap-3 rounded-xl border p-4">
      <div className="flex items-start justify-between gap-3">
        <p className="text-xs text-muted-foreground">Started {formatRelative(a.createdAt)}</p>
        <Badge variant={variant}>{label}</Badge>
      </div>
      <ApprovalDetails approval={a} />
    </div>
  )
}
