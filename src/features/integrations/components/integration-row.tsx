"use client"

import { ExternalLinkIcon, HistoryIcon, KeyRoundIcon, MoreHorizontalIcon, PencilIcon, SendIcon, Trash2Icon } from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"
import { ConfirmDialog } from "@/components/app/confirm-dialog"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Spinner } from "@/components/ui/spinner"
import { Switch } from "@/components/ui/switch"
import { errorMessage } from "@/lib/api/errors"
import { formatRelative } from "@/lib/format"
import { useDeleteIntegration, useRotateSecret, useTestIntegration, useUpdateIntegration, type Integration } from "../api"
import { integrationName } from "../catalog"
import { ServiceIcon } from "./service-icon"

const onError = (e: unknown) => toast.error(errorMessage(e))

export function IntegrationRow({
  formId,
  integration: i,
  onSecret,
  onEdit,
  onLog,
}: {
  formId: string
  integration: Integration
  onSecret: (secret: string) => void
  onEdit: () => void
  onLog: () => void
}) {
  const update = useUpdateIntegration(formId)
  const remove = useDeleteIntegration(formId)
  const test = useTestIntegration(formId)
  const rotate = useRotateSecret(formId)
  const [removing, setRemoving] = useState(false)
  const target = i.url ?? i.account

  return (
    <li className="flex items-start gap-3 rounded-xl border p-3">
      <ServiceIcon type={i.type} />
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-center gap-2 text-sm font-medium">
          {integrationName(i)}
          {!i.enabled && <Badge variant="outline">Paused</Badge>}
          {i.onlyAutomations && <Badge variant="secondary">Automations only</Badge>}
        </p>
        {i.spreadsheetUrl ? (
          <a href={i.spreadsheetUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs text-muted-foreground underline-offset-4 hover:underline">
            Open spreadsheet{i.account ? ` (${i.account})` : ""} <ExternalLinkIcon className="size-3" />
          </a>
        ) : (
          target && <p className="truncate text-xs text-muted-foreground">{target}</p>
        )}
        <p className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground" role="status">
          {test.isPending ? (
            <>
              <Spinner className="size-3" /> Sending a test…
            </>
          ) : i.lastDeliveryAt ? (
            `Last delivery ${formatRelative(i.lastDeliveryAt)}: ${i.lastError ? "failed" : "sent"}`
          ) : (
            "Nothing sent yet"
          )}
        </p>
        {i.lastError && <p className="mt-0.5 text-xs break-words text-destructive">{i.lastError}</p>}
      </div>
      <Switch
        aria-label={`${integrationName(i)}: ${i.enabled ? "on" : "paused"}`}
        checked={i.enabled}
        onCheckedChange={(enabled) => update.mutate({ id: i.id, enabled }, { onError })}
      />
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon-sm" aria-label={`Options for ${integrationName(i)}`}>
            <MoreHorizontalIcon />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-52">
          <DropdownMenuItem
            onSelect={() =>
              test.mutate(i.id, {
                onSuccess: (r) => (r.ok ? toast.success(r.error ?? `Test sent in ${r.durationMs.toLocaleString("en")} ms`) : toast.error(`Test failed: ${r.error}`)),
                onError,
              })
            }
          >
            <SendIcon /> Send test
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={onLog}>
            <HistoryIcon /> Delivery log
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={onEdit}>
            <PencilIcon /> Edit
          </DropdownMenuItem>
          {i.type === "webhook" && (
            <DropdownMenuItem onSelect={() => rotate.mutate(i.id, { onSuccess: (r) => onSecret(r.secret), onError })}>
              <KeyRoundIcon /> New signing secret
            </DropdownMenuItem>
          )}
          <DropdownMenuItem variant="destructive" onSelect={() => setRemoving(true)}>
            <Trash2Icon /> Remove
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <ConfirmDialog
        open={removing}
        onOpenChange={setRemoving}
        title={`Remove ${integrationName(i)}?`}
        description="New responses are no longer sent there, and its delivery log is deleted. Everything it already received stays."
        action="Remove"
        pending={remove.isPending}
        onConfirm={() => remove.mutate(i.id, { onSuccess: () => toast.success("Integration removed"), onError })}
      />
    </li>
  )
}
