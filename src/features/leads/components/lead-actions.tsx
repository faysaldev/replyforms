"use client"

import { ChevronDownIcon, DownloadIcon, InboxIcon, PlusIcon } from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"
import { SubmitButton } from "@/components/app/submit-button"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useForms } from "@/features/forms/api"
import { useWorkspace } from "@/features/workspaces/context"
import { errorMessage } from "@/lib/api/errors"
import { downloadLeads, useCreateLead, useImportLeads } from "../api"
import type { LeadFilters } from "../types"
import { cleaned, LeadDetailsForm } from "./lead-details-form"

const onError = (e: unknown) => toast.error(errorMessage(e))

function ImportDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const { workspace } = useWorkspace()
  const forms = useForms(workspace.id, { status: "active", q: "" })
  const run = useImportLeads()
  const [formId, setFormId] = useState("")
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Add contacts from responses</DialogTitle>
          <DialogDescription>
            New responses add contacts by themselves once a question has “Save to contact as” set in the form builder. This does the same for the responses you already have. Doing
            it twice adds nothing twice.
          </DialogDescription>
        </DialogHeader>
        <Select value={formId} onValueChange={setFormId}>
          <SelectTrigger className="w-full" aria-label="Form">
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
        {forms.hasNextPage && (
          <Button variant="link" size="sm" className="h-auto self-start p-0" onClick={() => void forms.fetchNextPage()}>
            Load more forms
          </Button>
        )}
        <SubmitButton
          type="button"
          disabled={!formId}
          pending={run.isPending}
          onClick={() =>
            run.mutate(formId, {
              onSuccess: ({ linked }) => {
                toast.success(linked ? `${linked.toLocaleString("en")} ${linked === 1 ? "response" : "responses"} linked to contacts` : "Nothing new to add")
                onOpenChange(false)
              },
              onError,
            })
          }
        >
          Add contacts
        </SubmitButton>
      </DialogContent>
    </Dialog>
  )
}

export function LeadActions({ filters, onCreated }: { filters: LeadFilters; onCreated: (id: string) => void }) {
  const { workspace, can } = useWorkspace()
  const create = useCreateLead()
  const [open, setOpen] = useState<"new" | "import" | null>(null)
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline">
            More <ChevronDownIcon data-icon="inline-end" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-60">
          {can("EDITOR") && (
            <DropdownMenuItem onSelect={() => setOpen("import")}>
              <InboxIcon /> Add from responses
            </DropdownMenuItem>
          )}
          <DropdownMenuItem onSelect={() => void downloadLeads(workspace.id, filters).catch(onError)}>
            <DownloadIcon /> Export these as CSV
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      {can("EDITOR") && (
        <Button onClick={() => setOpen("new")}>
          <PlusIcon data-icon="inline-start" /> New contact
        </Button>
      )}
      <ImportDialog open={open === "import"} onOpenChange={(o) => setOpen(o ? "import" : null)} />
      <Dialog open={open === "new"} onOpenChange={(o) => setOpen(o ? "new" : null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>New contact</DialogTitle>
            <DialogDescription>Later responses with the same email address are added to this contact.</DialogDescription>
          </DialogHeader>
          <LeadDetailsForm
            action="Add contact"
            pending={create.isPending}
            onSave={(d, failed) =>
              create.mutate(cleaned(d), {
                onSuccess: ({ lead }) => {
                  setOpen(null)
                  onCreated(lead.id)
                },
                onError: failed,
              })
            }
          />
        </DialogContent>
      </Dialog>
    </>
  )
}
