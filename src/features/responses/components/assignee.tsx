"use client"

import { UserAvatar } from "@/components/app/user-avatar"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useMembers } from "@/features/workspaces/api"
import { useWorkspace } from "@/features/workspaces/context"
import type { Person } from "../review"

export const personName = (p: Pick<Person, "name" | "email">) => p.name || p.email

export function PersonLabel({ person }: { person: Person }) {
  return (
    <span className="inline-flex min-w-0 items-center gap-1.5">
      <UserAvatar user={person} className="size-5 rounded-full text-[10px]" />
      <span className="truncate">{personName(person)}</span>
    </span>
  )
}

/** The workspace's members as people to assign. */
export function usePeople(): Person[] {
  const { workspace } = useWorkspace()
  return (useMembers(workspace.id).data ?? []).map((m) => ({ id: m.userId, name: m.name, email: m.email, avatarUrl: m.avatarUrl }))
}

const NOBODY = "none"

/** `value` undefined = nothing chosen yet; `placeholder` then says what choosing does. */
export function AssigneeSelect({
  value,
  onChange,
  disabled,
  id,
  label = "Assigned to",
  placeholder,
}: {
  value: Person | null | undefined
  onChange: (person: Person | null) => void
  disabled?: boolean
  id?: string
  label?: string
  placeholder?: string
}) {
  const people = usePeople()
  // Someone who has left the workspace still shows until it is given to someone else.
  const options = value && !people.some((p) => p.id === value.id) ? [value, ...people] : people
  return (
    <Select value={value === undefined ? "" : (value?.id ?? NOBODY)} onValueChange={(v) => onChange(options.find((p) => p.id === v) ?? null)} disabled={disabled}>
      <SelectTrigger id={id} size="sm" className="w-full" aria-label={label}>
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={NOBODY}>Nobody</SelectItem>
        {options.map((p) => (
          <SelectItem key={p.id} value={p.id}>
            <PersonLabel person={p} />
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
