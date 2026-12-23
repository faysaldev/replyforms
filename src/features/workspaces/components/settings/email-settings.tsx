"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { TriangleAlertIcon } from "lucide-react"
import { useState } from "react"
import { useForm } from "react-hook-form"
import { toast } from "sonner"
import { z } from "zod"
import { ConfirmDialog } from "@/components/app/confirm-dialog"
import { SubmitButton } from "@/components/app/submit-button"
import { useReportUnsaved } from "@/components/app/unsaved-changes"
import { TextField } from "@/components/app/text-field"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { FieldGroup } from "@/components/ui/field"
import { Skeleton } from "@/components/ui/skeleton"
import { Spinner } from "@/components/ui/spinner"
import { errorMessage } from "@/lib/api/errors"
import { handleFormError } from "@/lib/forms"
import { useDeleteMailServer, useMailServer, useSaveMailServer, useTestMailServer, type MailServer } from "../../admin-api"
import { useWorkspace } from "../../context"

const schema = z.object({
  fromEmail: z.email("Enter a valid email address"),
  fromName: z.string().trim().max(100),
  host: z.string().trim().min(1, "Enter the server's name").max(253),
  port: z.string().refine((v) => /^\d+$/.test(v) && Number(v) >= 1 && Number(v) <= 65535, "Enter a port, like 587"),
  username: z.string().trim().max(320),
  password: z.string().max(500),
})

function MailServerForm({ saved }: { saved: MailServer | null }) {
  const { workspace } = useWorkspace()
  const save = useSaveMailServer(workspace.id)
  const remove = useDeleteMailServer(workspace.id)
  const test = useTestMailServer(workspace.id)
  const [removing, setRemoving] = useState(false)
  const form = useForm({
    resolver: zodResolver(schema),
    values: {
      fromEmail: saved?.fromEmail ?? "",
      fromName: saved?.fromName ?? "",
      host: saved?.host ?? "",
      port: String(saved?.port ?? 587),
      username: saved?.username ?? "",
      password: "",
    },
  })

  useReportUnsaved(form.formState.isDirty)

  return (
    <form
      noValidate
      onSubmit={form.handleSubmit((v) =>
        save.mutate(
          { host: v.host, port: Number(v.port), username: v.username || undefined, password: v.password || undefined, fromEmail: v.fromEmail, fromName: v.fromName || undefined },
          {
            onSuccess: () => {
              form.reset({ ...v, password: "" })
              toast.success("Saved. Emails now go through your server.")
            },
            onError: (e) => handleFormError(e, form.setError, ["host", "port", "username", "password", "fromEmail", "fromName"]),
          },
        ),
      )}
    >
      <FieldGroup>
        {saved?.error && (
          <Alert variant="destructive">
            <TriangleAlertIcon />
            <AlertTitle>The last email didn&apos;t go through your server</AlertTitle>
            <AlertDescription>{saved.error}</AlertDescription>
          </Alert>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField control={form.control} name="fromEmail" type="email" label="Send from" placeholder="forms@yourcompany.com" />
          <TextField control={form.control} name="fromName" label="Sender name" placeholder={workspace.name} />
        </div>
        <div className="grid gap-4 sm:grid-cols-[1fr_8rem]">
          <TextField control={form.control} name="host" label="Server (SMTP)" placeholder="smtp.yourcompany.com" spellCheck={false} />
          <TextField control={form.control} name="port" label="Port" inputMode="numeric" />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField control={form.control} name="username" label="User name" autoComplete="off" />
          <TextField
            control={form.control}
            name="password"
            type="password"
            label="Password"
            autoComplete="new-password"
            placeholder={saved?.hasPassword ? "Saved. Type to replace" : ""}
            description="With Gmail or Outlook, create an app password."
          />
        </div>
        <div className="flex flex-wrap gap-2">
          <SubmitButton pending={save.isPending} disabled={!form.formState.isDirty}>
            {saved ? "Save changes" : "Check and turn on"}
          </SubmitButton>
          {saved && (
            <>
              <Button
                type="button"
                variant="outline"
                disabled={test.isPending || form.formState.isDirty}
                onClick={() => test.mutate(undefined, { onSuccess: (r) => toast.success(`Test email sent to ${r.sentTo}`), onError: (e) => toast.error(errorMessage(e)) })}
              >
                {test.isPending && <Spinner data-icon="inline-start" />} Send me a test
              </Button>
              <Button type="button" variant="ghost" onClick={() => setRemoving(true)}>
                Stop using it
              </Button>
            </>
          )}
        </div>
      </FieldGroup>
      <ConfirmDialog
        open={removing}
        onOpenChange={setRemoving}
        title="Stop using your mail server?"
        description="Emails go out from ReplyForms again. The saved server and password are deleted."
        action="Stop using it"
        pending={remove.isPending}
        onConfirm={() =>
          remove.mutate(undefined, { onSuccess: () => (setRemoving(false), toast.success("Emails go out from ReplyForms again")), onError: (e) => toast.error(errorMessage(e)) })
        }
      />
    </form>
  )
}

/** The workspace's own SMTP server, for emails about its forms. */
export function EmailSettings() {
  const { workspace } = useWorkspace()
  const server = useMailServer(workspace.id)
  return (
    <Card>
      <CardHeader>
        <CardTitle>Send from your own address</CardTitle>
        <CardDescription>Emails to respondents and your team come from your address instead of ours. Sign-in emails always come from ReplyForms.</CardDescription>
      </CardHeader>
      <CardContent>
        {server.isPending ? (
          <Skeleton className="h-64" />
        ) : server.isError ? (
          <p className="text-sm text-destructive">{errorMessage(server.error)}</p>
        ) : (
          <MailServerForm saved={server.data} />
        )}
      </CardContent>
    </Card>
  )
}
