"use client"

import { CheckIcon, RefreshCwIcon, Trash2Icon } from "lucide-react"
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
import { cn } from "@/lib/utils"
import { isReady, useDomainActions, useDomains, type Domain } from "../api"

type DnsRecord = Domain["records"][number]

/** What to type at the DNS provider: most add the domain by themselves. */
const shortName = (name: string, zone: string | null) => (zone && name === zone ? "@" : zone && name.endsWith(`.${zone}`) ? name.slice(0, -zone.length - 1) : name)
const isAddress = (value: string) => /^[\d.]+$|:/.test(value)

/** What is wrong with a record that was looked for and not found, and how to fix it. */
export function problemWith(r: DnsRecord, zone: string | null): string | null {
  const seen = r.seen.join(", ")
  switch (r.problem) {
    case "wrong_name":
      return `The record is there, but under the name ${seen}. Change its name to “${shortName(r.name, zone)}”${zone ? `: your DNS provider adds .${zone} by itself` : ""}.`
    case "wrong_value":
      return r.type === "CNAME" && r.seen.every(isAddress)
        ? `${r.name} leads to an address (${seen}) and not to the value below. Remove the A or AAAA record with this name. With Cloudflare, set the record to “DNS only” (grey cloud).`
        : `A ${r.type} record is there, but with another value: ${seen}. Replace it with the value below.`
    case "missing":
      return "Not found yet. If you added it just now, wait a little: it can take up to an hour."
    default:
      return null
  }
}

function RecordStep({ record: r, zone, checked }: { record: DnsRecord; zone: string | null; checked: boolean }) {
  const problem = checked ? problemWith(r, zone) : null
  const short = shortName(r.name, zone)
  return (
    <>
      <p className="flex flex-wrap items-center gap-2 font-medium">
        Add a {r.type} record
        {r.found ? (
          <Badge variant="secondary">Found</Badge>
        ) : (
          problem && <Badge variant={r.problem === "missing" ? "outline" : "destructive"}>{r.problem === "missing" ? "Not found yet" : "Needs a change"}</Badge>
        )}
      </p>
      <p className="text-muted-foreground">{r.type === "TXT" ? "It proves that the domain is yours." : "It sends visitors of this address to your forms."}</p>
      {!r.found && (
        <>
          {problem && <p className={r.problem === "missing" ? undefined : "text-destructive"}>{problem}</p>}
          <dl className="mt-1 grid grid-cols-[3.5rem_1fr] items-center gap-x-3 gap-y-1">
            <dt className="text-muted-foreground">Name</dt>
            <dd>
              <CopyValue value={short} label={`${r.type} name`} />
            </dd>
            <dt className="text-muted-foreground">Value</dt>
            <dd>
              <CopyValue value={r.value} label={`${r.type} value`} />
            </dd>
          </dl>
          {short !== r.name && <p className="text-xs text-muted-foreground">If your provider asks for the full name: {r.name}</p>}
        </>
      )}
    </>
  )
}

/** What to do, in order, with the state of each record. */
function Steps({ domain: d }: { domain: Domain }) {
  const steps: { id: string; done: boolean; body: ReactNode }[] = [
    {
      id: "open",
      done: d.records.some((r) => r.found),
      body: (
        <>
          <p className="font-medium">Open the DNS settings of {d.zone ?? d.host}</p>
          <p className="text-muted-foreground">You find them where the domain was bought, or where its website is managed. Look for “DNS” or “DNS records”.</p>
        </>
      ),
    },
    ...d.records.map((r) => ({ id: r.type, done: r.found, body: <RecordStep record={r} zone={d.zone} checked={d.checkedAt !== null} /> })),
    {
      id: "check",
      done: false,
      body: (
        <>
          <p className="font-medium">Press “Check now”</p>
          <p className="text-muted-foreground">You can close this page in the meantime and check again later.</p>
        </>
      ),
    },
  ]
  return (
    <ol className="flex flex-col gap-4 rounded-lg bg-muted/40 p-3 text-sm sm:p-4">
      {steps.map((s, i) => (
        <li key={s.id} className="flex gap-3">
          <span
            className={cn(
              "flex size-6 shrink-0 items-center justify-center rounded-full border bg-background text-xs font-medium tabular-nums",
              s.done && "border-transparent bg-emerald-600 text-white",
            )}
          >
            {s.done ? <CheckIcon className="size-3.5" aria-label="Done" /> : i + 1}
          </span>
          <div className="flex min-w-0 flex-1 flex-col gap-1">{s.body}</div>
        </li>
      ))}
    </ol>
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
      {!ready && <Steps domain={d} />}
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
