"use client"

import { FileUpIcon, TriangleAlertIcon } from "lucide-react"
import { useRef, useState } from "react"
import { Controller, useForm, useWatch } from "react-hook-form"
import { toast } from "sonner"
import { ConfirmDialog } from "@/components/app/confirm-dialog"
import { CopyValue } from "@/components/app/copy-value"
import { SubmitButton } from "@/components/app/submit-button"
import { useReportUnsaved } from "@/components/app/unsaved-changes"
import { TextField } from "@/components/app/text-field"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import { useDomains } from "@/features/domains/api"
import { DomainList } from "@/features/domains/components/domain-list"
import { ROLE_LABEL } from "@/features/workspaces/roles"
import { errorMessage } from "@/lib/api/errors"
import { handleFormError } from "@/lib/forms"
import { formatDate, formatRelative } from "@/lib/format"
import { useDeleteSso, useSaveSso, useSso, type Sso, type SsoConnection, type SsoInput } from "../api"
import { readProviderMetadata } from "../metadata"

const JOIN_ROLES: SsoConnection["defaultRole"][] = ["EDITOR", "REVIEWER", "VIEWER"]
type Values = Omit<SsoInput, "certificates"> & { certificates: string }

/** Several certificates (while a provider changes its key) go below each other. */
const splitPem = (text: string) =>
  text.includes("-----BEGIN")
    ? text
        .split(/(?<=-----END CERTIFICATE-----)/)
        .map((c) => c.trim())
        .filter(Boolean)
    : text.trim()
      ? [text.trim()]
      : []

function Provider({ sso, proven }: { sso: Sso; proven: boolean }) {
  const saved = sso.connection
  const save = useSaveSso()
  const remove = useDeleteSso()
  const file = useRef<HTMLInputElement>(null)
  const [removing, setRemoving] = useState(false)
  const form = useForm<Values>({
    values: {
      entityId: saved?.entityId ?? "",
      ssoUrl: saved?.ssoUrl ?? "",
      certificates: saved?.certificates.map((c) => c.pem.trim()).join("\n") ?? "",
      defaultRole: saved?.defaultRole ?? "VIEWER",
      enabled: saved?.enabled ?? false,
      enforced: saved?.enforced ?? false,
    },
  })
  const [enabled, enforced] = useWatch({ control: form.control, name: ["enabled", "enforced"] })

  useReportUnsaved(form.formState.isDirty)

  const readFile = async (picked: File | undefined) => {
    if (!picked) return
    const found = readProviderMetadata(await picked.text())
    if (!found) return void toast.error("This isn't the metadata file of an identity provider.")
    form.setValue("entityId", found.entityId, { shouldDirty: true })
    form.setValue("ssoUrl", found.ssoUrl, { shouldDirty: true })
    form.setValue("certificates", found.certificates.map((c) => `-----BEGIN CERTIFICATE-----\n${c.match(/.{1,64}/g)!.join("\n")}\n-----END CERTIFICATE-----`).join("\n"), {
      shouldDirty: true,
    })
    toast.success("Filled in from the file. Check it and save.")
  }

  return (
    <form
      noValidate
      onSubmit={form.handleSubmit((v) =>
        save.mutate(
          { ...v, enforced: v.enabled && v.enforced, certificates: splitPem(v.certificates) },
          {
            onSuccess: () => (form.reset(v), toast.success(v.enabled ? "Company sign-in is on" : "Saved")),
            onError: (e) =>
              handleFormError(e, (name, err) => form.setError(String(name).split(".")[0] as keyof Values, err), [
                "entityId",
                "ssoUrl",
                "certificates",
                "certificates.0",
                "certificates.1",
                "certificates.2",
                "certificates.3",
                "enabled",
                "enforced",
              ] as never[]),
          },
        ),
      )}
    >
      <FieldGroup>
        <div>
          <input ref={file} type="file" accept=".xml,text/xml,application/xml" className="hidden" onChange={(e) => (void readFile(e.target.files?.[0]), (e.target.value = ""))} />
          <Button type="button" variant="outline" onClick={() => file.current?.click()}>
            <FileUpIcon data-icon="inline-start" /> Fill in from a metadata file
          </Button>
        </div>
        <TextField control={form.control} name="entityId" label="Provider's entity ID" placeholder="https://idp.yourcompany.com/…" spellCheck={false} autoComplete="off" />
        <TextField
          control={form.control}
          name="ssoUrl"
          label="Sign-in address"
          type="url"
          placeholder="https://idp.yourcompany.com/sso/saml"
          spellCheck={false}
          autoComplete="off"
        />
        <Controller
          control={form.control}
          name="certificates"
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid || undefined}>
              <FieldLabel htmlFor="sso-cert">Signing certificate (X.509)</FieldLabel>
              <Textarea
                id="sso-cert"
                rows={5}
                className="max-h-60 font-mono text-xs"
                spellCheck={false}
                placeholder="-----BEGIN CERTIFICATE-----"
                aria-invalid={fieldState.invalid || undefined}
                {...field}
              />
              {saved?.certificates.map((c, i) => (
                <FieldDescription key={i} className={c.expired ? "text-destructive" : undefined}>
                  {c.subject}: {c.expired ? "expired" : "valid until"} {formatDate(c.expiresAt)}
                </FieldDescription>
              ))}
              <FieldError errors={[fieldState.error]} />
            </Field>
          )}
        />
        <Controller
          control={form.control}
          name="defaultRole"
          render={({ field }) => (
            <Field>
              <FieldLabel htmlFor="sso-role">New people join as</FieldLabel>
              <Select value={field.value} onValueChange={field.onChange}>
                <SelectTrigger id="sso-role" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {JOIN_ROLES.map((r) => (
                    <SelectItem key={r} value={r}>
                      {ROLE_LABEL[r]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FieldDescription>Whoever signs in for the first time becomes a member. You can change their role later.</FieldDescription>
            </Field>
          )}
        />
        <Controller
          control={form.control}
          name="enabled"
          render={({ field, fieldState }) => (
            <Field orientation="horizontal" className="items-start justify-between">
              <div>
                <FieldLabel htmlFor="sso-enabled">Allow company sign-in</FieldLabel>
                <FieldDescription>{proven ? "Passwords keep working too." : "Prove an email domain above first."}</FieldDescription>
                <FieldError errors={[fieldState.error]} />
              </div>
              <Switch id="sso-enabled" checked={field.value} disabled={!proven && !field.value} onCheckedChange={field.onChange} />
            </Field>
          )}
        />
        {enabled && (
          <Controller
            control={form.control}
            name="enforced"
            render={({ field, fieldState }) => (
              <Field orientation="horizontal" className="items-start justify-between">
                <div>
                  <FieldLabel htmlFor="sso-enforced">Require it</FieldLabel>
                  <FieldDescription>
                    {saved?.lastLoginAt
                      ? `Members with your email domain can't use a password or Google any more. Owners still can, so you never lock yourself out. Last company sign-in: ${formatRelative(saved.lastLoginAt)}.`
                      : "Save, then sign in this way once. After that you can require it."}
                  </FieldDescription>
                  <FieldError errors={[fieldState.error]} />
                </div>
                <Switch id="sso-enforced" checked={field.value} disabled={!saved?.lastLoginAt && !field.value} onCheckedChange={field.onChange} />
              </Field>
            )}
          />
        )}
        {enforced && !saved?.enforced && (
          <p className="flex items-start gap-2 text-sm text-amber-700 dark:text-amber-300">
            <TriangleAlertIcon className="mt-0.5 size-4 shrink-0" aria-hidden /> When you save, members with your email domain are signed out and have to sign in through your
            provider.
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          <SubmitButton pending={save.isPending} disabled={!form.formState.isDirty}>
            Save
          </SubmitButton>
          {saved && (
            <Button type="button" variant="ghost" className="text-destructive hover:text-destructive" onClick={() => setRemoving(true)}>
              Remove
            </Button>
          )}
        </div>
      </FieldGroup>
      <ConfirmDialog
        open={removing}
        onOpenChange={setRemoving}
        title="Remove company sign-in?"
        description="Everyone signs in with a password or Google again. People without a password can set one with “Forgot password?”. Members stay."
        action="Remove"
        pending={remove.isPending}
        onConfirm={() =>
          remove.mutate(undefined, { onSuccess: () => (setRemoving(false), toast.success("Company sign-in removed")), onError: (e) => toast.error(errorMessage(e)) })
        }
      />
    </form>
  )
}

/** SAML single sign-on: three steps, in the order people do them. */
export function SsoSettings() {
  const sso = useSso()
  const proven = useDomains("EMAIL").data?.some((d) => d.verified) ?? false
  return (
    <div className="flex flex-col gap-6">
      <Card>
        <CardHeader>
          <CardTitle>1. Your email domain</CardTitle>
          <CardDescription>
            Company sign-in (SAML) lets members use the account they have at Okta, Microsoft Entra, Google Workspace or another provider. Prove first which email addresses are
            yours.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <DomainList kind="EMAIL" label="The part after the @" placeholder="yourcompany.com" />
        </CardContent>
      </Card>
      {sso.isError ? (
        <p className="text-sm text-destructive">{errorMessage(sso.error)}</p>
      ) : !sso.data ? (
        <Skeleton className="h-64 rounded-xl" />
      ) : (
        <>
          <Card>
            <CardHeader>
              <CardTitle>2. Add ReplyForms at your provider</CardTitle>
              <CardDescription>Create a SAML app there with these values. The name ID must be the person&apos;s email address.</CardDescription>
            </CardHeader>
            <CardContent>
              <dl className="grid gap-x-4 gap-y-3 text-sm sm:grid-cols-[13rem_1fr]">
                {[
                  ["Reply address (ACS URL)", sso.data.service.acsUrl],
                  ["Entity ID (audience)", sso.data.service.entityId],
                  ["Metadata address", sso.data.service.metadataUrl],
                ].map(([label, value]) => (
                  <div key={label} className="contents">
                    <dt className="text-muted-foreground">{label}</dt>
                    <dd>
                      <CopyValue value={value!} label={label!} />
                    </dd>
                  </div>
                ))}
              </dl>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>3. Your provider&apos;s details</CardTitle>
              <CardDescription>From the app you just made there.</CardDescription>
            </CardHeader>
            <CardContent>
              <Provider sso={sso.data} proven={proven} />
            </CardContent>
          </Card>
        </>
      )}
    </div>
  )
}
