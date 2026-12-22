"use client"

import { ExternalLinkIcon, XIcon } from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"
import { SubmitButton } from "@/components/app/submit-button"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { FieldError } from "@/components/ui/field"
import { InputGroup, InputGroupAddon, InputGroupInput, InputGroupText } from "@/components/ui/input-group"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useForms } from "@/features/forms/api"
import { useWorkspace } from "@/features/workspaces/context"
import { ApiError, errorMessage } from "@/lib/api/errors"
import { useDomainActions, type Domain } from "../api"
import { DomainList } from "./domain-list"

function Pages({ domain: d }: { domain: Domain }) {
  const { workspace, can } = useWorkspace()
  const { addPage, removePage } = useDomainActions()
  const forms = useForms(workspace.id, { status: "active", q: "" })
  const [formId, setFormId] = useState("")
  const [path, setPath] = useState("")
  const [error, setError] = useState<string>()

  return (
    <div className="flex flex-col gap-3 border-t pt-3 text-sm">
      {d.pages.length > 0 && (
        <ul className="flex flex-col gap-1.5">
          {d.pages.map((p) => (
            <li key={p.id} className="flex items-center gap-2">
              <a href={p.url} target="_blank" rel="noreferrer" className="inline-flex min-w-0 items-center gap-1 font-medium underline-offset-4 hover:underline">
                <span className="truncate">/{p.path}</span> <ExternalLinkIcon className="size-3 shrink-0" aria-hidden />
              </a>
              <span className="min-w-0 truncate text-muted-foreground">{p.form.title}</span>
              {can("EDITOR") && (
                <Button
                  variant="ghost"
                  size="icon-xs"
                  className="ml-auto"
                  aria-label={`Remove /${p.path}`}
                  disabled={removePage.isPending}
                  onClick={() => removePage.mutate({ domainId: d.id, pageId: p.id }, { onError: (e) => toast.error(errorMessage(e)) })}
                >
                  <XIcon />
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
      {can("EDITOR") && (
        <form
          className="flex flex-col gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            setError(undefined)
            addPage.mutate(
              { domainId: d.id, formId, path },
              {
                onSuccess: () => {
                  setFormId("")
                  setPath("")
                },
                onError: (err) => setError((err instanceof ApiError && err.fieldIssues[0]?.message) || errorMessage(err)),
              },
            )
          }}
        >
          <div className="flex flex-wrap gap-2">
            <Select value={formId} onValueChange={setFormId}>
              <SelectTrigger size="sm" className="w-full sm:w-56" aria-label="Form to show">
                <SelectValue placeholder="Choose a form" />
              </SelectTrigger>
              <SelectContent>
                {forms.data?.pages
                  .flatMap((p) => p.forms)
                  .map((f) => (
                    <SelectItem key={f.id} value={f.id}>
                      <span className="truncate">{f.title}</span>
                    </SelectItem>
                  ))}
              </SelectContent>
            </Select>
            <InputGroup className="h-8 min-w-0 flex-1 basis-56">
              <InputGroupAddon>
                <InputGroupText className="max-w-40 truncate">{d.host}/</InputGroupText>
              </InputGroupAddon>
              <InputGroupInput
                aria-label="Address"
                maxLength={100}
                placeholder="contact"
                spellCheck={false}
                autoCapitalize="none"
                value={path}
                onChange={(e) => setPath(e.target.value)}
              />
            </InputGroup>
            <SubmitButton size="sm" variant="outline" className="h-8" pending={addPage.isPending} disabled={!formId}>
              Add form
            </SubmitButton>
          </div>
          {error && <FieldError>{error}</FieldError>}
          {forms.hasNextPage && (
            <Button type="button" variant="link" size="sm" className="h-auto self-start p-0" onClick={() => void forms.fetchNextPage()}>
              Load more forms
            </Button>
          )}
        </form>
      )}
    </div>
  )
}

/** Forms on the customer's own address, like forms.example.com/contact. */
export function DomainSettings() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Your own domain</CardTitle>
        <CardDescription>
          Show forms on your address, like forms.yourcompany.com/contact. The normal links keep working. An HTTPS certificate is made for you, free of charge.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <DomainList kind="FORMS" label="Domain" placeholder="forms.yourcompany.com" details={(d) => d.verified && <Pages domain={d} />} />
      </CardContent>
    </Card>
  )
}
