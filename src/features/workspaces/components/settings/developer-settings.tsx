"use client"

import { CheckIcon, CopyIcon, KeyRoundIcon, PlusIcon, Trash2Icon } from "lucide-react"
import Link from "next/link"
import { useId, useState } from "react"
import { toast } from "sonner"
import { ConfirmDialog } from "@/components/app/confirm-dialog"
import { SubmitButton } from "@/components/app/submit-button"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import { errorMessage } from "@/lib/api/errors"
import { formatDate, formatRelative } from "@/lib/format"
import { useApiKeys, useCreateApiKey, useDeleteApiKey, type ApiKey, type ApiScope } from "../../admin-api"
import { useWorkspace } from "../../context"

const SCOPES: { id: ApiScope; label: string; hint: string }[] = [
  { id: "forms:read", label: "Read forms", hint: "Titles and questions" },
  { id: "responses:read", label: "Read responses", hint: "All answers, sensitive ones too" },
  { id: "responses:write", label: "Change responses", hint: "Stage and tags" },
  { id: "webhooks:write", label: "Manage webhooks", hint: "Needed by Zapier, Make and n8n apps" },
]
const EXPIRY = { "30": "In 30 days", "90": "In 90 days", "365": "In 1 year", never: "Never" } as const

function NewKey({ onCreated }: { onCreated: (key: string) => void }) {
  const { workspace } = useWorkspace()
  const create = useCreateApiKey(workspace.id)
  const ids = { name: useId(), expiry: useId() }
  const [name, setName] = useState("")
  const [scopes, setScopes] = useState<ApiScope[]>(["forms:read", "responses:read"])
  const [expiry, setExpiry] = useState<keyof typeof EXPIRY>("365")

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        create.mutate({ name: name.trim(), scopes, expiresInDays: expiry === "never" ? null : Number(expiry) }, { onSuccess: (r) => onCreated(r.key) })
      }}
    >
      <FieldGroup>
        <Field>
          <FieldLabel htmlFor={ids.name}>Name</FieldLabel>
          <Input id={ids.name} autoFocus maxLength={60} placeholder="What uses it, e.g. Website sync" value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
        <fieldset className="flex flex-col gap-2.5">
          <legend className="mb-2.5 text-sm font-medium">What it may do</legend>
          {SCOPES.map((s) => (
            <label key={s.id} className="flex items-start gap-2 text-sm">
              <Checkbox
                className="mt-0.5"
                checked={scopes.includes(s.id)}
                onCheckedChange={(on) => setScopes(on === true ? [...scopes, s.id] : scopes.filter((x) => x !== s.id))}
              />
              <span>
                {s.label} <span className="block text-xs text-muted-foreground">{s.hint}</span>
              </span>
            </label>
          ))}
        </fieldset>
        <Field>
          <FieldLabel htmlFor={ids.expiry}>Stops working</FieldLabel>
          <Select value={expiry} onValueChange={(v) => setExpiry(v as keyof typeof EXPIRY)}>
            <SelectTrigger id={ids.expiry} className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {Object.entries(EXPIRY).map(([id, label]) => (
                <SelectItem key={id} value={id}>
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        {create.isError && <FieldError>{errorMessage(create.error)}</FieldError>}
        <SubmitButton pending={create.isPending} disabled={!name.trim() || scopes.length === 0}>
          Create key
        </SubmitButton>
      </FieldGroup>
    </form>
  )
}

function KeyRow({ apiKey: k, onDelete }: { apiKey: ApiKey; onDelete: () => void }) {
  const expired = k.expiresAt !== null && new Date(k.expiresAt) < new Date()
  return (
    <li className="flex items-start gap-3 py-3">
      <KeyRoundIcon className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
      <div className="min-w-0 flex-1 text-sm">
        <p className="font-medium break-words">
          {k.name} <code className="ml-1 font-mono text-xs font-normal text-muted-foreground">{k.prefix}…</code>
        </p>
        <p className="text-xs text-muted-foreground">
          {SCOPES.filter((s) => k.scopes.includes(s.id))
            .map((s) => s.label)
            .join(", ")}
        </p>
        <p className="text-xs text-muted-foreground">
          {k.lastUsedAt ? `Last used ${formatRelative(k.lastUsedAt)}` : "Never used"} · Created {formatDate(k.createdAt)}
          {k.createdBy && ` by ${k.createdBy}`} · {expired ? <span className="text-destructive">Expired</span> : k.expiresAt ? `Until ${formatDate(k.expiresAt)}` : "No end date"}
        </p>
      </div>
      <Button variant="ghost" size="icon-sm" aria-label={`Delete ${k.name}`} onClick={onDelete}>
        <Trash2Icon />
      </Button>
    </li>
  )
}

/** Keys for the public API. */
export function DeveloperSettings() {
  const { workspace } = useWorkspace()
  const keys = useApiKeys(workspace.id)
  const remove = useDeleteApiKey(workspace.id)
  const [creating, setCreating] = useState(false)
  const [created, setCreated] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const [deleting, setDeleting] = useState<ApiKey | null>(null)
  const [confirming, setConfirming] = useState(false) // apart from the key, so its name stays while the dialog fades out

  return (
    <Card>
      <CardHeader>
        <CardTitle>API keys</CardTitle>
        <CardDescription>
          For your own scripts and apps.{" "}
          <Link href="/developers" className="underline underline-offset-4">
            Read the API guide
          </Link>
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {created && (
          <Alert>
            <KeyRoundIcon />
            <AlertTitle>Your new key (shown once)</AlertTitle>
            <AlertDescription className="flex flex-col gap-2">
              <code className="block rounded bg-muted px-2 py-1 font-mono text-xs break-all">{created}</code>
              <p className="text-xs">Keep it out of websites and apps people can open: whoever has it can use it.</p>
              <div className="flex gap-2">
                <Button size="sm" variant="outline" onClick={() => void navigator.clipboard.writeText(created).then(() => setCopied(true))}>
                  {copied ? <CheckIcon data-icon="inline-start" /> : <CopyIcon data-icon="inline-start" />} {copied ? "Copied" : "Copy key"}
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setCreated(null)}>
                  I&apos;ve saved it
                </Button>
              </div>
            </AlertDescription>
          </Alert>
        )}
        {keys.isPending ? (
          <Skeleton className="h-16" />
        ) : keys.isError ? (
          <p className="text-sm text-destructive">{errorMessage(keys.error)}</p>
        ) : keys.data.length === 0 ? (
          <p className="text-sm text-muted-foreground">No keys yet.</p>
        ) : (
          <ul className="divide-y">
            {keys.data.map((k) => (
              <KeyRow key={k.id} apiKey={k} onDelete={() => (setDeleting(k), setConfirming(true))} />
            ))}
          </ul>
        )}
        <Button variant="outline" className="self-start" onClick={() => setCreating(true)}>
          <PlusIcon data-icon="inline-start" /> New key
        </Button>
      </CardContent>

      <Dialog open={creating} onOpenChange={setCreating}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>New API key</DialogTitle>
            <DialogDescription>It works for every form in {workspace.name}.</DialogDescription>
          </DialogHeader>
          <NewKey
            onCreated={(key) => {
              setCreated(key)
              setCopied(false)
              setCreating(false)
            }}
          />
        </DialogContent>
      </Dialog>
      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        title={`Delete “${deleting?.name}”?`}
        description="Everything that uses this key stops working right away. This can't be undone."
        action="Delete key"
        pending={remove.isPending}
        onConfirm={() =>
          deleting && remove.mutate(deleting.id, { onSuccess: () => (setConfirming(false), setCreated((key) => (key?.startsWith(deleting.prefix) ? null : key)), toast.success("Key deleted")), onError: (e) => toast.error(errorMessage(e)) })
        }
      />
    </Card>
  )
}
