"use client"

import { ChevronDownIcon, ExternalLinkIcon } from "lucide-react"
import Link from "next/link"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"
import { useWorkspace } from "@/features/workspaces/context"
import { formatRelative } from "@/lib/format"
import { workspacePath } from "@/lib/navigation"
import type { Approval } from "../api"
import { APPROVAL_STATUS, ApprovalDetails } from "./approval-card"

interface ApprovalItemProps {
  approval: Approval
  open: boolean
  onOpenChange: (open: boolean) => void
  selected: boolean
  /** Left out where the reader can't answer. */
  onSelect?: (selected: boolean) => void
}

/** One line per approval: who, which form, how much. Opens for the answers, the steps and the decision. */
export function ApprovalItem({ approval: a, open, onOpenChange, selected, onSelect }: ApprovalItemProps) {
  const { workspace } = useWorkspace()
  const { label, variant } = APPROVAL_STATUS[a.status]
  const who = a.respondent ?? "Response without a name"
  return (
    <Collapsible open={open} onOpenChange={onOpenChange}>
      <div className="flex items-center gap-3 pl-4 has-[>button:hover]:bg-muted/50">
        {onSelect && <Checkbox aria-label={`Select ${who}`} checked={selected} onCheckedChange={(on) => onSelect(on === true)} />}
        <CollapsibleTrigger className="group flex min-w-0 flex-1 items-center gap-3 py-3 pr-4 text-left text-sm outline-none focus-visible:bg-muted">
          <span className="min-w-0 flex-1">
            <span className="block truncate font-medium">{who}</span>{" "}
            <span className="block truncate text-xs text-muted-foreground">
              {a.form.title} · {formatRelative(a.finishedAt ?? a.createdAt)}
            </span>
          </span>{" "}
          {a.total && <span className="shrink-0 font-medium tabular-nums">{a.total}</span>}{" "}
          {!a.waitingForMe && <Badge variant={variant}>{label}</Badge>}
          <ChevronDownIcon className="size-4 shrink-0 text-muted-foreground transition-transform group-data-[state=open]:rotate-180" aria-hidden />
        </CollapsibleTrigger>
      </div>
      <CollapsibleContent className="flex flex-col gap-3 px-4 pb-4">
        <ApprovalDetails approval={a} answers />
        {a.canOpen && (
          <Button variant="link" size="sm" className="self-start p-0" asChild>
            <Link href={workspacePath(workspace.slug, `/forms/${a.form.id}/responses?response=${a.submissionId}`)}>
              Open the full response <ExternalLinkIcon data-icon="inline-end" />
            </Link>
          </Button>
        )}
      </CollapsibleContent>
    </Collapsible>
  )
}
