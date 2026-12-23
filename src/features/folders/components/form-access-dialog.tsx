"use client"

import { XIcon } from "lucide-react"
import { useId, useState } from "react"
import { toast } from "sonner"
import { SubmitButton } from "@/components/app/submit-button"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field"
import { Label } from "@/components/ui/label"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import { PersonLabel, usePeople } from "@/features/responses/components/assignee"
import type { Person } from "@/features/responses/review"
import { ROLE_LABEL } from "@/features/workspaces/roles"
import { errorMessage } from "@/lib/api/errors"
import { useFormAccess, useSaveFormAccess, type FormAccessList, type FormMemberRole } from "../api"

const ROLES: { id: FormMemberRole; hint: string }[] = [
  { id: "EDITOR", hint: "Change the form" },
  { id: "REVIEWER", hint: "Work on responses" },
  { id: "VIEWER", hint: "Look only" },
]

function RoleSelect({ value, disabled, label, onChange }: { value: FormMemberRole; disabled: boolean; label: string; onChange: (role: FormMemberRole) => void }) {
  return (
    <Select value={value} disabled={disabled} onValueChange={(v) => onChange(v as FormMemberRole)}>
      <SelectTrigger size="sm" className="w-32" aria-label={label}>
        <SelectValue>{ROLE_LABEL[value]}</SelectValue>
      </SelectTrigger>
      <SelectContent>
        {ROLES.map((r) => (
          <SelectItem key={r.id} value={r.id}>
            {ROLE_LABEL[r.id]} <span className="text-muted-foreground">· {r.hint}</span>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

function AccessForm({ formId, access, onSaved }: { formId: string; access: FormAccessList; onSaved: () => void }) {
  const save = useSaveFormAccess(formId)
  const people = usePeople()
  const addId = useId()
  const [restricted, setRestricted] = useState(access.restricted)
  const [members, setMembers] = useState<{ user: Person; role: FormMemberRole }[]>(access.members)
  const [newRole, setNewRole] = useState<FormMemberRole>("VIEWER")
  const readOnly = !access.canManage
  const others = people.filter((p) => !members.some((m) => m.user.id === p.id))

  return (
    <form
      className="flex min-w-0 flex-col gap-5"
      onSubmit={(e) => {
        e.preventDefault()
        save.mutate(
          { restricted, members: members.map((m) => ({ userId: m.user.id, role: m.role })) },
          {
            onSuccess: () => {
              toast.success("Access saved")
              onSaved()
            },
            onError: (err) => toast.error(errorMessage(err)),
          },
        )
      }}
    >
      <RadioGroup value={restricted ? "chosen" : "all"} onValueChange={(v) => setRestricted(v === "chosen")} disabled={readOnly} aria-label="Who can open this form">
        <Label className="items-start rounded-lg border p-3 font-normal has-data-[state=checked]:border-primary has-data-[state=checked]:bg-primary/5">
          <RadioGroupItem value="all" className="mt-0.5" />
          <span className="flex flex-col gap-0.5">
            <span className="font-medium">Everyone in the workspace</span>
            <span className="text-muted-foreground">With the role they have there. People below can get a higher one here.</span>
          </span>
        </Label>
        <Label className="items-start rounded-lg border p-3 font-normal has-data-[state=checked]:border-primary has-data-[state=checked]:bg-primary/5">
          <RadioGroupItem value="chosen" className="mt-0.5" />
          <span className="flex flex-col gap-0.5">
            <span className="font-medium">Only people you choose</span>
            <span className="text-muted-foreground">Others don&apos;t see the form or its responses. Owners and admins always do.</span>
          </span>
        </Label>
      </RadioGroup>

      {members.length > 0 && (
        <ul className="divide-y rounded-lg border">
          {members.map((m) => (
            <li key={m.user.id} className="flex items-center gap-2 px-3 py-2 text-sm">
              <span className="min-w-0 flex-1">
                <PersonLabel person={m.user} />
              </span>
              <RoleSelect
                value={m.role}
                disabled={readOnly}
                label={`Role of ${m.user.name || m.user.email}`}
                onChange={(role) => setMembers(members.map((x) => (x === m ? { ...m, role } : x)))}
              />
              {!readOnly && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`Remove ${m.user.name || m.user.email}`}
                  onClick={() => setMembers(members.filter((x) => x !== m))}
                >
                  <XIcon />
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}

      {readOnly ? (
        <p className="text-sm text-muted-foreground">Only admins and whoever made the form can change this.</p>
      ) : (
        <>
          <Field>
            <FieldLabel htmlFor={addId}>Add someone as</FieldLabel>
            <div className="flex gap-2">
              <RoleSelect value={newRole} disabled={others.length === 0} label="Role of the person you add" onChange={setNewRole} />
              <Select value="" onValueChange={(id) => setMembers([...members, { user: people.find((p) => p.id === id)!, role: newRole }])} disabled={others.length === 0}>
                <SelectTrigger id={addId} size="sm" className="min-w-0 flex-1">
                  <SelectValue placeholder={others.length ? "Choose a person" : "Everyone is on the list"} />
                </SelectTrigger>
                <SelectContent>
                  {others.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      <PersonLabel person={p} />
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <FieldDescription>Someone new? Invite them to the workspace first.</FieldDescription>
          </Field>
          <SubmitButton pending={save.isPending}>Save access</SubmitButton>
        </>
      )}
    </form>
  )
}

/** Which teammates can open a form, and what they may do there. */
export function FormAccessDialog({ formId, title, open, onOpenChange }: { formId: string; title: string; open: boolean; onOpenChange: (open: boolean) => void }) {
  const access = useFormAccess(formId, open)
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Team access</DialogTitle>
          <DialogDescription>Who in your workspace can open “{title}”. It doesn&apos;t change who can fill it in.</DialogDescription>
        </DialogHeader>
        {access.isError ? (
          <p className="text-sm text-destructive">{errorMessage(access.error)}</p>
        ) : !access.data ? (
          <Skeleton className="h-48" />
        ) : (
          <AccessForm key={access.dataUpdatedAt} formId={formId} access={access.data} onSaved={() => onOpenChange(false)} />
        )}
      </DialogContent>
    </Dialog>
  )
}
