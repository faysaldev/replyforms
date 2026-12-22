"use client"

import { ArrowLeftIcon, CheckIcon, CopyIcon, KeyRoundIcon, PlusIcon } from "lucide-react"
import { useEffect, useState } from "react"
import { toast } from "sonner"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Skeleton } from "@/components/ui/skeleton"
import { Spinner } from "@/components/ui/spinner"
import { useProviders } from "@/features/auth/api"
import type { FormDefinition } from "@/features/forms/types"
import { errorMessage } from "@/lib/api/errors"
import { connectGoogle, useConnect, useCreateWebhook, useIntegrations, useUpdateIntegration, type IntegrationType } from "../api"
import { GROUPS, SERVICES, integrationName } from "../catalog"
import { ConnectionForm, type ConnectionBody } from "./connection-form"
import { DeliveryLog } from "./delivery-log"
import { IntegrationRow } from "./integration-row"
import { ServiceIcon } from "./service-icon"

const OUTCOMES: Record<string, [ok: boolean, message: string]> = {
  google_connected: [true, "Google is connected."],
  google_cancelled: [false, "The Google connection was cancelled."],
  google_state: [false, "The Google connection expired. Please try again."],
  google_forbidden: [false, "You need editor access to connect Google."],
  google_failed: [false, "Couldn't connect Google. Please try again."],
}

type Screen = { name: "list" } | { name: "choose" } | { name: "connect"; type: IntegrationType } | { name: "edit" | "log"; id: string }
const LIST: Screen = { name: "list" }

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

function Catalog({ onPick }: { onPick: (type: IntegrationType) => void }) {
  return (
    <div className="flex flex-col gap-5">
      {GROUPS.map((group) => (
        <section key={group} aria-label={group}>
          <h3 className="mb-2 text-xs font-medium text-muted-foreground">{group}</h3>
          <ul className="grid gap-2 sm:grid-cols-2">
            {(Object.keys(SERVICES) as IntegrationType[])
              .filter((t) => SERVICES[t].group === group)
              .map((t) => (
                <li key={t}>
                  <button
                    type="button"
                    onClick={() => onPick(t)}
                    className="flex w-full items-center gap-3 rounded-xl border p-3 text-left transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                  >
                    <ServiceIcon type={t} />
                    <span className="min-w-0">
                      <span className="block text-sm font-medium">{SERVICES[t].name}</span>
                      <span className="block text-xs text-muted-foreground">{SERVICES[t].blurb}</span>
                    </span>
                  </button>
                </li>
              ))}
          </ul>
        </section>
      ))}
    </div>
  )
}

function GoogleConnect({ formId, type }: { formId: string; type: "google_sheets" | "google_calendar" }) {
  const providers = useProviders()
  const [connecting, setConnecting] = useState(false)
  if (providers.data && !providers.data.google)
    return <p className="text-sm text-muted-foreground">Not available yet: this server has no Google keys (GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET).</p>
  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-muted-foreground">{SERVICES[type].steps[0]}</p>
      <Button
        className="self-start"
        disabled={connecting || !providers.data}
        onClick={() => {
          setConnecting(true)
          connectGoogle(formId, type === "google_sheets" ? "sheets" : "calendar").catch((e) => {
            setConnecting(false)
            toast.error(errorMessage(e))
          })
        }}
      >
        {connecting && <Spinner data-icon="inline-start" />} Continue with Google
      </Button>
    </div>
  )
}

/** Where new responses go: other services, webhooks, and what was delivered. */
export function IntegrationsDialog({
  formId,
  def,
  readOnly,
  open,
  onOpenChange,
}: {
  formId: string
  def: FormDefinition
  readOnly: boolean
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const list = useIntegrations(formId, open && !readOnly)
  const webhook = useCreateWebhook(formId)
  const connect = useConnect(formId)
  const update = useUpdateIntegration(formId)
  const [screen, setScreen] = useState<Screen>(LIST)
  const [secret, setSecret] = useState<string | null>(null)
  const current = "id" in screen ? list.data?.find((i) => i.id === screen.id) : undefined

  // Coming back from Google: show the outcome once and clean the address.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const outcome = params.get("integrations")
    if (outcome === null) return
    if (outcome) {
      const [ok, message] = OUTCOMES[outcome] ?? [false, "Something went wrong."]
      if (ok) toast.success(message)
      else toast.error(message)
    }
    params.delete("integrations")
    window.history.replaceState(null, "", `${window.location.pathname}${params.size ? `?${params}` : ""}`)
  }, [])

  const submit = async (input: ConnectionBody, onError: (e: unknown) => void) => {
    try {
      if (input.kind === "webhook") setSecret((await webhook.mutateAsync(input.body)).secret)
      else if (input.kind === "connect") {
        await connect.mutateAsync(input.body)
        toast.success("Connected. Use “Send test” to see it work.")
      } else if (current) {
        await update.mutateAsync({ id: current.id, ...input.body })
        toast.success("Integration saved")
      }
      setScreen(LIST)
    } catch (e) {
      onError(e)
    }
  }

  const title = {
    list: "Integrations",
    choose: "Add an integration",
    connect: "type" in screen ? `Connect ${SERVICES[screen.type].name}` : "",
    edit: current ? `Edit ${integrationName(current)}` : "",
    log: current ? `Deliveries to ${integrationName(current)}` : "",
  }[screen.name]

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (!o) setScreen(LIST)
        onOpenChange(o)
      }}
    >
      <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-1.5">
            {screen.name !== "list" && (
              <Button variant="ghost" size="icon-sm" className="-ml-1.5" aria-label="Back" onClick={() => setScreen(screen.name === "connect" ? { name: "choose" } : LIST)}>
                <ArrowLeftIcon />
              </Button>
            )}
            {title}
          </DialogTitle>
          <DialogDescription className={screen.name === "list" ? undefined : "sr-only"}>
            Send new responses to the tools you already use. If one is down, we try again by ourselves.
          </DialogDescription>
        </DialogHeader>

        {readOnly ? (
          <p className="text-sm text-muted-foreground">You need editor access to manage integrations.</p>
        ) : screen.name === "choose" ? (
          <Catalog onPick={(type) => setScreen({ name: "connect", type })} />
        ) : screen.name === "connect" ? (
          screen.type === "google_sheets" || screen.type === "google_calendar" ? (
            <GoogleConnect formId={formId} type={screen.type} />
          ) : (
            <ConnectionForm key={screen.type} type={screen.type} def={def} pending={webhook.isPending || connect.isPending} onSubmit={(b, onError) => void submit(b, onError)} />
          )
        ) : screen.name === "edit" && current ? (
          <ConnectionForm key={current.id} type={current.type} integration={current} def={def} pending={update.isPending} onSubmit={(b, onError) => void submit(b, onError)} />
        ) : screen.name === "log" && current ? (
          <DeliveryLog formId={formId} integration={current} />
        ) : (
          <div className="flex flex-col gap-4">
            {secret && <SecretReveal secret={secret} onDone={() => setSecret(null)} />}
            {list.isPending ? (
              <Skeleton className="h-20 rounded-xl" />
            ) : list.isError ? (
              <p className="text-sm text-destructive">{errorMessage(list.error)}</p>
            ) : list.data.length === 0 ? (
              <Catalog onPick={(type) => setScreen({ name: "connect", type })} />
            ) : (
              <>
                <ul className="flex flex-col gap-2">
                  {list.data.map((i) => (
                    <IntegrationRow
                      key={i.id}
                      formId={formId}
                      integration={i}
                      onSecret={setSecret}
                      onEdit={() => setScreen({ name: "edit", id: i.id })}
                      onLog={() => setScreen({ name: "log", id: i.id })}
                    />
                  ))}
                </ul>
                <Button variant="outline" className="self-start" onClick={() => setScreen({ name: "choose" })}>
                  <PlusIcon data-icon="inline-start" /> Add an integration
                </Button>
              </>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
