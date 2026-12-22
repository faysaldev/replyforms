"use client"

import { RefreshCwIcon, Trash2Icon } from "lucide-react"
import { useState, type ReactNode } from "react"
import { useForm } from "react-hook-form"
import { toast } from "sonner"
import { ConfirmDialog } from "@/components/app/confirm-dialog"
import { CopyValue } from "@/components/app/copy-value"
import { SubmitButton } from "@/components/app/submit-button"
import { TextField } from "@/components/app/text-field"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { Spinner } from "@/components/ui/spinner"
import { useWorkspace } from "@/features/workspaces/context"
import { errorMessage } from "@/lib/api/errors"
import { handleFormError } from "@/lib/forms"
import { formatRelative } from "@/lib/format"
import { isReady, useDomainActions, useDomains, type Domain } from "../api"

function Records({ domain }: { domain: Domain }) {
  return (
    <div className="flex flex-col gap-3 rounded-lg bg-muted/40 p-3 text-sm">
      <p>Add these records where you manage {domain.host} (its DNS settings). It can take an hour until they are seen.</p>
      <ul className="flex flex-col gap-3">
        {domain.records.map((r) => (
          <li key={r.type} className="grid grid-cols-[4rem_1fr] items-center gap-x-3 gap-y-1">
            <span className="text-xs text-muted-foreground">Type</span>
            <span className="flex items-center gap-2 font-medium">
              {r.type} <Badge variant={r.found ? "secondary" : "outline"}>{r.found ? "Found" : "Not found yet"}</Badge>
            </span>
            <span className="text-xs text-muted-foreground">Name</span>
            <CopyValue value={r.name} label={`${r.type} name`} />
            <span className="text-xs text-muted-foreground">Value</span>
            <CopyValue value={r.value} label={`${r.type} value`} />
          </li>
        ))}
      </ul>
    </div>
  )
}

function DomainRow({ domain: d, children }: { domain: Domain; children?: ReactNode }) {
  const { can } = useWorkspace()
  const { check, remove } = useDomainActions()
  const [confirming, setConfirming] = useState(false)
  const ready = isReady(d)
  return (
    <li className="flex flex-col gap-3 rounded-xl border p-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className="min-w-0 font-medium break-all">{d.host}</span>
        <Badge variant={ready ? "secondary" : "outline"}>{ready ? "Ready" : d.verified ? "Not pointing here yet" : "Waiting for DNS"}</Badge>
        {can("ADMIN") && (
          <span className="ml-auto flex gap-1">
            <Button
              variant="ghost"
              size="sm"
              disabled={check.isPending}
              onClick={() =>
                check.mutate(d.id, {
                  onSuccess: (now) => (isReady(now) ? toast.success(`${d.host} is ready`) : toast.info("Not all records are visible yet. Try again later.")),
                  onError: (e) => toast.error(errorMessage(e)),
                })
              }
            >
              {check.isPending ? <Spinner data-icon="inline-start" /> : <RefreshCwIcon data-icon="inline-start" />} Check now
            </Button>
            <Button variant="ghost" size="icon-sm" aria-label={`Remove ${d.host}`} onClick={() => setConfirming(true)}>
              <Trash2Icon />
            </Button>
          </span>
        )}
      </div>
      {!ready && <Records domain={d} />}
      {children}
      {d.checkedAt && !ready && <p className="text-xs text-muted-foreground">Last checked {formatRelative(d.checkedAt)}</p>}
      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        title={`Remove ${d.host}?`}
        description={d.kind === "FORMS" ? "Links with this domain stop working. The forms themselves stay." : "People with this email domain can no longer use company sign-in."}
        action="Remove domain"
        pending={remove.isPending}
        onConfirm={() => remove.mutate(d.id, { onSuccess: () => toast.success("Domain removed"), onError: (e) => toast.error(errorMessage(e)) })}
      />
    </li>
  )
}

/** Domains of one kind: add, prove, remove. `details` adds to a row what the kind needs. */
export function DomainList({ kind, label, placeholder, details }: { kind: Domain["kind"]; label: string; placeholder: string; details?: (domain: Domain) => ReactNode }) {
  const { can } = useWorkspace()
  const domains = useDomains(kind)
  const { add } = useDomainActions()
  const form = useForm({ defaultValues: { host: "" } })
  return (
    <div className="flex flex-col gap-4">
      {domains.isError ? (
        <p className="text-sm text-destructive">{errorMessage(domains.error)}</p>
      ) : !domains.data ? (
        <Skeleton className="h-16" />
      ) : (
        <ul className="flex flex-col gap-3 empty:hidden">
          {domains.data.map((d) => (
            <DomainRow key={d.id} domain={d}>
              {details?.(d)}
            </DomainRow>
          ))}
        </ul>
      )}
      {can("ADMIN") && (
        <form
          noValidate
          className="flex items-end gap-2"
          onSubmit={form.handleSubmit(({ host }) => add.mutate({ host, kind }, { onSuccess: () => form.reset(), onError: (e) => handleFormError(e, form.setError, ["host"]) }))}
        >
          <TextField control={form.control} name="host" label={label} placeholder={placeholder} spellCheck={false} autoCapitalize="none" autoComplete="off" />
          <SubmitButton variant="outline" pending={add.isPending} className={form.formState.errors.host ? "mb-7" : undefined}>
            Add domain
          </SubmitButton>
        </form>
      )}
    </div>
  )
}
