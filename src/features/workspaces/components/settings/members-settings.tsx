"use client"

import { MoreHorizontalIcon } from "lucide-react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { UserAvatar } from "@/components/app/user-avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { errorMessage } from "@/lib/api/errors"
import { formatDate, formatRelative } from "@/lib/format"
import { useInvites, useMembers, useRemoveMember, useRevokeInvite, useUpdateMemberRole, type Member } from "../../api"
import { useWorkspace } from "../../context"
import { ROLE_LABEL, assignableRoles } from "../../roles"
import { InviteDialog } from "./invite-dialog"

function RowsSkeleton({ rows = 3 }: { rows?: number }) {
  return Array.from({ length: rows }, (_, i) => (
    <TableRow key={i}>
      <TableCell colSpan={4}>
        <Skeleton className="h-8 w-full" />
      </TableCell>
    </TableRow>
  ))
}

function MemberRow({ member }: { member: Member }) {
  const { workspace, user } = useWorkspace()
  const router = useRouter()
  const updateRole = useUpdateMemberRole(workspace.id)
  const remove = useRemoveMember(workspace.id)
  const isSelf = member.userId === user.id
  const roles = assignableRoles(workspace.role, member.role)

  const onRemove = () =>
    remove.mutate(member.userId, {
      onSuccess: () => {
        toast.success(isSelf ? `You left ${workspace.name}` : `${member.name ?? member.email} removed`)
        if (isSelf) router.replace("/")
      },
      onError: (e) => toast.error(errorMessage(e)),
    })

  return (
    <TableRow>
      <TableCell>
        <div className="flex items-center gap-3">
          <UserAvatar user={member} />
          <div className="min-w-0">
            <p className="truncate text-sm font-medium">
              {member.name ?? member.email}
              {isSelf && <span className="ml-1.5 text-xs font-normal text-muted-foreground">(you)</span>}
            </p>
            <p className="truncate text-xs text-muted-foreground">{member.email}</p>
          </div>
        </div>
      </TableCell>
      <TableCell>
        {roles.length > 0 ? (
          <Select
            value={member.role}
            disabled={updateRole.isPending}
            onValueChange={(role) =>
              updateRole.mutate(
                { userId: member.userId, role: role as Member["role"] },
                {
                  onSuccess: () => toast.success(`${member.name ?? member.email} is now ${ROLE_LABEL[role as Member["role"]].toLowerCase()}`),
                  onError: (e) => toast.error(errorMessage(e)),
                },
              )
            }
          >
            <SelectTrigger size="sm" className="w-32" aria-label={`Role for ${member.email}`}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {roles.map((r) => (
                <SelectItem key={r} value={r}>
                  {ROLE_LABEL[r]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        ) : (
          <Badge variant="secondary">{ROLE_LABEL[member.role]}</Badge>
        )}
      </TableCell>
      <TableCell className="hidden text-sm text-muted-foreground sm:table-cell">{formatDate(member.joinedAt)}</TableCell>
      <TableCell className="text-right">
        {(isSelf || roles.length > 0) && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon-sm" aria-label={`Actions for ${member.email}`}>
                <MoreHorizontalIcon />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem variant="destructive" onSelect={onRemove} disabled={remove.isPending}>
                {isSelf ? "Leave workspace" : "Remove from workspace"}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </TableCell>
    </TableRow>
  )
}

function PendingInvites() {
  const { workspace } = useWorkspace()
  const invites = useInvites(workspace.id)
  const revoke = useRevokeInvite(workspace.id)

  if (!invites.data?.length) return null

  return (
    <Card>
      <CardHeader>
        <CardTitle>Pending invites</CardTitle>
        <CardDescription>Invites expire after 7 days. Re-inviting the same email sends a fresh link.</CardDescription>
      </CardHeader>
      <CardContent className="px-0">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="pl-6">Email</TableHead>
              <TableHead>Role</TableHead>
              <TableHead className="hidden sm:table-cell">Expires</TableHead>
              <TableHead className="pr-6 text-right">
                <span className="sr-only">Actions</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {invites.data.map((invite) => (
              <TableRow key={invite.id}>
                <TableCell className="pl-6">
                  <p className="text-sm font-medium">{invite.email}</p>
                  <p className="text-xs text-muted-foreground">Invited by {invite.invitedBy.name ?? "a teammate"}</p>
                </TableCell>
                <TableCell>
                  <Badge variant="outline">{ROLE_LABEL[invite.role]}</Badge>
                </TableCell>
                <TableCell className="hidden text-sm text-muted-foreground sm:table-cell">{formatRelative(invite.expiresAt)}</TableCell>
                <TableCell className="pr-6 text-right">
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={revoke.isPending}
                    onClick={() =>
                      revoke.mutate(invite.id, {
                        onSuccess: () => toast.success(`Invite to ${invite.email} revoked`),
                        onError: (e) => toast.error(errorMessage(e)),
                      })
                    }
                  >
                    Revoke
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  )
}

export function MembersSettings() {
  const { workspace, can } = useWorkspace()
  const members = useMembers(workspace.id)

  return (
    <div className="flex flex-col gap-6">
      <Card>
        <CardHeader>
          <CardTitle>Members</CardTitle>
          <CardDescription>People who can access {workspace.name}.</CardDescription>
          {can("ADMIN") && (
            <CardAction>
              <InviteDialog />
            </CardAction>
          )}
        </CardHeader>
        <CardContent className="px-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="pl-6">Member</TableHead>
                <TableHead>Role</TableHead>
                <TableHead className="hidden sm:table-cell">Joined</TableHead>
                <TableHead className="pr-6 text-right">
                  <span className="sr-only">Actions</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody className="[&_td:first-child]:pl-6 [&_td:last-child]:pr-6">
              {members.isPending ? (
                <RowsSkeleton />
              ) : members.isError ? (
                <TableRow>
                  <TableCell colSpan={4} className="text-sm text-destructive">
                    {errorMessage(members.error)}
                  </TableCell>
                </TableRow>
              ) : (
                members.data.map((m) => <MemberRow key={m.userId} member={m} />)
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
      {can("ADMIN") && <PendingInvites />}
    </div>
  )
}
