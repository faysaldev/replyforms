"use client"

import { DownloadIcon, SearchIcon, Trash2Icon } from "lucide-react"
import Link from "next/link"
import { useId, useState } from "react"
import { toast } from "sonner"
import { SubmitButton } from "@/components/app/submit-button"
import { AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Field, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Spinner } from "@/components/ui/spinner"
import { errorMessage } from "@/lib/api/errors"
import { saveBlob } from "@/lib/download"
import { workspacePath } from "@/lib/navigation"
import { useErasePerson, useExportPerson, useFindPerson, type PersonMatches } from "../../admin-api"
import { useWorkspace } from "../../context"

const count = (n: number, noun: string) => `${n.toLocaleString("en")} ${noun}${n === 1 ? "" : "s"}`

/** "2 responses and a contact": what we hold about one person. */
const holdings = (responses: number, contact: boolean) => [responses > 0 && count(responses, "response"), contact && "a contact"].filter(Boolean).join(" and ")

function EraseDialog({
  email,
  matches: found,
  open,
  onOpenChange,
  onErased,
}: {
  email: string
  matches: PersonMatches
  open: boolean
  onOpenChange: (open: boolean) => void
  onErased: () => void
}) {
  const { workspace } = useWorkspace()
  const erase = useErasePerson(workspace.id)
  const id = useId()
  const [typed, setTyped] = useState("")
  const matches = typed.trim().toLowerCase() === email.toLowerCase()
  return (
    <AlertDialog
      open={open}
      onOpenChange={(o) => {
        setTyped("")
        onOpenChange(o)
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete {holdings(found.total, found.contact)} for good?</AlertDialogTitle>
          <AlertDialogDescription>
            Every response with this address is deleted, with its files, notes and tasks, and so is their contact. This can&apos;t be undone. Copies already sent to other services
            stay there.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <form
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault()
            if (matches) {
              erase.mutate(email, {
                onSuccess: (r) => {
                  toast.success(`Deleted ${holdings(r.erased, r.contact) || "nothing: it was already gone"}`)
                  onErased()
                },
                onError: (err) => toast.error(errorMessage(err)),
              })
            }
          }}
        >
          <Field>
            <FieldLabel htmlFor={id}>Type {email} to confirm</FieldLabel>
            <Input id={id} autoFocus autoComplete="off" value={typed} onChange={(e) => setTyped(e.target.value)} />
          </Field>
          <AlertDialogFooter>
            <AlertDialogCancel type="button">Cancel</AlertDialogCancel>
            <SubmitButton variant="destructive" pending={erase.isPending} disabled={!matches}>
              Delete for good
            </SubmitButton>
          </AlertDialogFooter>
        </form>
      </AlertDialogContent>
    </AlertDialog>
  )
}

/** Answers "what do you have about me?" and "delete it" requests. */
export function PrivacySettings() {
  const { workspace } = useWorkspace()
  const find = useFindPerson(workspace.id)
  const exportPerson = useExportPerson(workspace.id)
  const [email, setEmail] = useState("")
  const [found, setFound] = useState<{ email: string; matches: PersonMatches } | null>(null)
  const [erasing, setErasing] = useState(false)

  const search = () => {
    const wanted = email.trim()
    if (wanted) find.mutate(wanted, { onSuccess: (matches) => setFound({ email: wanted, matches }), onError: (e) => toast.error(errorMessage(e)) })
  }
  const download = (address: string) =>
    exportPerson.mutate(address, {
      onSuccess: (data) => saveBlob(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }), "personal-data.json"),
      onError: (e) => toast.error(errorMessage(e)),
    })

  return (
    <Card>
      <CardHeader>
        <CardTitle>One person&apos;s data</CardTitle>
        <CardDescription>
          When someone asks what you have about them, or asks you to delete it. Looks for their address in your contacts and in the email answers of every form.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            search()
          }}
        >
          <Input type="email" aria-label="Their email address" placeholder="name@example.com" value={email} onChange={(e) => setEmail(e.target.value)} />
          <SubmitButton variant="outline" pending={find.isPending} disabled={!email.trim()}>
            {!find.isPending && <SearchIcon data-icon="inline-start" />} Search
          </SubmitButton>
        </form>
        {found &&
          (found.matches.total === 0 && !found.matches.contact ? (
            <p role="status" className="text-sm text-muted-foreground">
              Nothing with {found.email}.
            </p>
          ) : (
            <div className="flex flex-col gap-3">
              <p role="status" className="text-sm font-medium">
                Found {holdings(found.matches.total, found.matches.contact)} with {found.email}
              </p>
              <ul className="divide-y rounded-lg border text-sm">
                {found.matches.contact && (
                  <li className="px-3 py-2">
                    <Link className="underline-offset-4 hover:underline" href={workspacePath(workspace.slug, `/leads?q=${encodeURIComponent(found.email)}`)}>
                      Open their contact
                    </Link>
                  </li>
                )}
                {found.matches.forms.map((f) => (
                  <li key={f.formId} className="flex items-center justify-between gap-3 px-3 py-2">
                    <Link
                      className="truncate underline-offset-4 hover:underline"
                      href={workspacePath(workspace.slug, `/forms/${f.formId}/responses?status=all&q=${encodeURIComponent(found.email)}`)}
                    >
                      {f.title}
                    </Link>
                    <span className="shrink-0 text-muted-foreground">
                      {count(f.responses, "response")}
                      {f.files > 0 && `, ${count(f.files, "file")}`}
                    </span>
                  </li>
                ))}
              </ul>
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" disabled={exportPerson.isPending} onClick={() => download(found.email)}>
                  {exportPerson.isPending ? <Spinner data-icon="inline-start" /> : <DownloadIcon data-icon="inline-start" />} Download their data
                </Button>
                <Button variant="outline" className="text-destructive hover:text-destructive" onClick={() => setErasing(true)}>
                  <Trash2Icon data-icon="inline-start" /> Delete all of it
                </Button>
              </div>
              <EraseDialog
                email={found.email}
                matches={found.matches}
                open={erasing}
                onOpenChange={setErasing}
                onErased={() => {
                  setErasing(false)
                  setFound(null)
                  setEmail("")
                }}
              />
            </div>
          ))}
        <p className="text-xs text-muted-foreground">To delete old responses automatically, open a form, then Settings → Tracking &amp; data.</p>
      </CardContent>
    </Card>
  )
}
