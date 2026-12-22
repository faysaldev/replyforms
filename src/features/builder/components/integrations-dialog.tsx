"use client"

import { CheckIcon, CopyIcon, ExternalLinkIcon, KeyRoundIcon, MoreHorizontalIcon, SendIcon, SheetIcon, Trash2Icon, WebhookIcon } from "lucide-react"
import { useEffect, useState } from "react"
import { toast } from "sonner"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { Spinner } from "@/components/ui/spinner"
import { Switch } from "@/components/ui/switch"
import { useProviders } from "@/features/auth/api"
import { connectGoogleSheets, useCreateWebhook, useDeleteIntegration, useIntegrations, useRotateSecret, useTestIntegration, useUpdateIntegration, type Integration } from "@/features/integrations/api"
import { ApiError, errorMessage } from "@/lib/api/errors"
import { formatRelative } from "@/lib/format"
import { useBuilderContext } from "../context"

const OUTCOMES: Record<string, [ok: boolean, message: string]> = {
  google_connected: [true, "Google Sheets connected: new responses will be added as rows."],
  google_cancelled: [false, "Google Sheets connection was cancelled."],
  google_state: [false, "The Google connection expired. Please try again."],
  google_forbidden: [false, "You need editor access to connect Google Sheets."],
  google_failed: [false, "Couldn't connect Google Sheets. Please try again."],
}

function SecretReveal({ secret, onDone }: { secret: string; onDone: () => void }) {
  const [copied, setCopied] = useState(false)
  return (
    <Alert>
      <KeyRoundIcon />
      <AlertTitle>Signing secret (shown once)</AlertTitle>
      <AlertDescription className="flex flex-col gap-2">
        <code className="block rounded bg-muted px-2 py-1 font-mono text-xs break-all">{secret}</code>
        <p className="text-xs">
          Verify each request: compute HMAC-SHA256 of <code>{"`${t}.${rawBody}`"}</code> with this secret and compare it to <code>v1</code> in the{" "}
          <code>X-ReplyForms-Signature</code> header (<code>t=…,v1=…</code>). Reject timestamps older than 5 minutes.
        </p>
        <div className="flex gap-2">
          <Button size="sm" variant="outline" onClick={() => void navigator.clipboard.writeText(secret).then(() => setCopied(true))}>
            {copied ? <CheckIcon data-icon="inline-start" /> : <CopyIcon data-icon="inline-start" />}
            {copied ? "Copied" : "Copy secret"}
          </Button>
          <Button size="sm" variant="ghost" onClick={onDone}>
            I&apos;ve saved it
          </Button>
        </div>
      </AlertDescription>
    </Alert>
  )
}

function IntegrationRow({ integration, onSecret }: { integration: Integration; onSecret: (s: string) => void }) {
  const { form } = useBuilderContext()
  const update = useUpdateIntegration(form.id)
  const remove = useDeleteIntegration(form.id)
  const test = useTestIntegration(form.id)
  const rotate = useRotateSecret(form.id)
  const webhook = integration.type === "webhook"
  const Icon = webhook ? WebhookIcon : SheetIcon
  const onError = (e: unknown) => toast.error(errorMessage(e))

  return (
    <Card className="gap-2 p-4">
      <div className="flex items-start gap-3">
        <Icon className="mt-0.5 size-5 shrink-0 text-muted-foreground" />
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-2 text-sm font-medium">
            {integration.name ?? (webhook ? "Webhook" : "Google Sheets")}
            {!integration.enabled && <Badge variant="outline">Paused</Badge>}
          </p>
          {webhook ? (
            <p className="truncate font-mono text-xs text-muted-foreground">{integration.url}</p>
          ) : (
            <a href={integration.spreadsheetUrl ?? "#"} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs text-muted-foreground underline-offset-4 hover:underline">
              Open spreadsheet{integration.account ? ` (${integration.account})` : ""} <ExternalLinkIcon className="size-3" />
            </a>
          )}
          <p className="mt-1 text-xs text-muted-foreground">
            {integration.lastDeliveryAt
              ? `Last delivery ${formatRelative(integration.lastDeliveryAt)}: ${integration.lastError ? "failed" : `OK${integration.lastStatus ? ` (${integration.lastStatus})` : ""}`}`
              : "No deliveries yet"}
          </p>
          {integration.lastError && <p className="mt-1 text-xs break-words text-destructive">{integration.lastError}</p>}
        </div>
        <Switch
          aria-label={integration.enabled ? "Pause" : "Resume"}
          checked={integration.enabled}
          onCheckedChange={(enabled) => update.mutate({ id: integration.id, enabled }, { onError })}
        />
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon-sm" aria-label="Integration actions">
              <MoreHorizontalIcon />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem
              onSelect={() =>
                test.mutate(integration.id, {
                  onSuccess: (r) => (r.ok ? toast.success(`Test delivered (${r.status}) in ${r.durationMs} ms`) : toast.error(`Test failed: ${r.error}`)),
                  onError,
                })
              }
            >
              <SendIcon /> Send test
            </DropdownMenuItem>
            {webhook && (
              <DropdownMenuItem onSelect={() => rotate.mutate(integration.id, { onSuccess: (r) => onSecret(r.secret), onError })}>
                <KeyRoundIcon /> New signing secret
              </DropdownMenuItem>
            )}
            <DropdownMenuItem variant="destructive" onSelect={() => remove.mutate(integration.id, { onSuccess: () => toast.success("Integration removed"), onError })}>
              <Trash2Icon /> Remove
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      {test.isPending && (
        <p className="flex items-center gap-2 text-xs text-muted-foreground">
          <Spinner /> Sending test…
        </p>
      )}
    </Card>
  )
}

/** Webhooks and Google Sheets: every new response is delivered automatically. */
export function IntegrationsDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const { form, readOnly } = useBuilderContext()
  const list = useIntegrations(form.id, open && !readOnly)
  const create = useCreateWebhook(form.id)
  const providers = useProviders()
  const [url, setUrl] = useState("")
  const [urlError, setUrlError] = useState<string | null>(null)
  const [secret, setSecret] = useState<string | null>(null)
  const [connecting, setConnecting] = useState(false)

  // Coming back from Google: show the outcome once and clean the URL.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const outcome = params.get("integrations")
    if (!outcome) return
    const [ok, message] = OUTCOMES[outcome] ?? [false, "Something went wrong."]
    if (ok) toast.success(message)
    else toast.error(message)
    params.delete("integrations")
    window.history.replaceState(null, "", `${window.location.pathname}${params.size ? `?${params}` : ""}`)
  }, [])

  const addWebhook = () =>
    create.mutate(
      { url: url.trim() },
      {
        onSuccess: (r) => {
          setSecret(r.secret)
          setUrl("")
          setUrlError(null)
        },
        onError: (e) => setUrlError(e instanceof ApiError && e.fieldIssues[0] ? e.fieldIssues[0].message : errorMessage(e)),
      },
    )

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Integrations</DialogTitle>
          <DialogDescription>Send every new response to your own systems. Deliveries retry automatically if the other side is down.</DialogDescription>
        </DialogHeader>
        {readOnly ? (
          <p className="text-sm text-muted-foreground">You need editor access to manage integrations.</p>
        ) : (
          <div className="flex flex-col gap-4">
            {secret && <SecretReveal secret={secret} onDone={() => setSecret(null)} />}

            {list.isPending ? (
              <Skeleton className="h-20 rounded-xl" />
            ) : list.data?.length ? (
              <div className="flex flex-col gap-2">
                {list.data.map((i) => (
                  <IntegrationRow key={i.id} integration={i} onSecret={setSecret} />
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">No integrations yet.</p>
            )}

            <Card className="gap-3 p-4">
              <p className="flex items-center gap-2 text-sm font-medium">
                <WebhookIcon className="size-4" /> Add a webhook
              </p>
              <form
                className="flex flex-col gap-2 sm:flex-row"
                onSubmit={(e) => {
                  e.preventDefault()
                  addWebhook()
                }}
              >
                <Input
                  type="url"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  placeholder="https://example.com/webhooks/replyforms"
                  aria-label="Webhook URL"
                  aria-invalid={urlError ? true : undefined}
                  className="font-mono text-xs"
                />
                <Button type="submit" disabled={!url.trim() || create.isPending}>
                  {create.isPending && <Spinner data-icon="inline-start" />}
                  Add webhook
                </Button>
              </form>
              {urlError && <p className="text-sm text-destructive">{urlError}</p>}
              <p className="text-xs text-muted-foreground">Each new response is POSTed as JSON and signed so you can verify it came from ReplyForms.</p>
            </Card>

            <Card className="gap-3 p-4">
              <p className="flex items-center gap-2 text-sm font-medium">
                <SheetIcon className="size-4" /> Google Sheets
              </p>
              <p className="text-xs text-muted-foreground">Creates a spreadsheet in your Google Drive and adds a row for every response. ReplyForms can only access files it creates.</p>
              {providers.data?.google ? (
                <Button
                  variant="outline"
                  className="self-start"
                  disabled={connecting}
                  onClick={() => {
                    setConnecting(true)
                    void connectGoogleSheets(form.id).catch((e) => {
                      setConnecting(false)
                      toast.error(errorMessage(e))
                    })
                  }}
                >
                  {connecting && <Spinner data-icon="inline-start" />}
                  Connect Google Sheets
                </Button>
              ) : (
                <p className="text-xs text-muted-foreground">Not available: the server needs GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET with the Sheets API enabled.</p>
              )}
            </Card>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
