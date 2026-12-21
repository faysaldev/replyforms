"use client"

import { useRouter } from "next/navigation"
import { useState } from "react"
import { toast } from "sonner"
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Spinner } from "@/components/ui/spinner"
import { errorMessage } from "@/lib/api/errors"
import { useDeleteWorkspace, useRemoveMember } from "../../api"
import { useWorkspace } from "../../context"

function Row({ title, description, action }: { title: string; description: string; action: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <p className="text-sm font-medium">{title}</p>
        <p className="text-sm text-muted-foreground">{description}</p>
      </div>
      {action}
    </div>
  )
}

export function DangerZone() {
  const { workspace, user, can } = useWorkspace()
  const router = useRouter()
  const remove = useRemoveMember(workspace.id)
  const del = useDeleteWorkspace(workspace.id)
  const [confirmName, setConfirmName] = useState("")

  const leave = () =>
    remove.mutate(user.id, {
      onSuccess: () => {
        toast.success(`You left ${workspace.name}`)
        router.replace("/")
      },
      onError: (e) => toast.error(errorMessage(e)),
    })

  const destroy = () =>
    del.mutate(undefined, {
      onSuccess: () => {
        toast.success(`${workspace.name} deleted`)
        router.replace("/")
      },
      onError: (e) => toast.error(errorMessage(e)),
    })

  return (
    <Card className="border-destructive/30">
      <CardHeader>
        <CardTitle>Danger zone</CardTitle>
        <CardDescription>These actions can&apos;t be undone.</CardDescription>
      </CardHeader>
      <CardContent className="divide-y">
        <Row
          title="Leave workspace"
          description="You'll lose access until someone invites you again."
          action={
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="outline">Leave</Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Leave {workspace.name}?</AlertDialogTitle>
                  <AlertDialogDescription>
                    You&apos;ll lose access to its forms, responses and leads. If you&apos;re the only owner, make someone else an owner first.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <Button variant="destructive" onClick={leave} disabled={remove.isPending}>
                    {remove.isPending && <Spinner data-icon="inline-start" />}
                    Leave workspace
                  </Button>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          }
        />
        {can("OWNER") && (
          <Row
            title="Delete workspace"
            description="Permanently deletes every form, response and lead in it, for all members."
            action={
              <AlertDialog onOpenChange={() => setConfirmName("")}>
                <AlertDialogTrigger asChild>
                  <Button variant="destructive">Delete</Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Delete {workspace.name}?</AlertDialogTitle>
                    <AlertDialogDescription>
                      This permanently deletes the workspace for all {workspace.memberCount} member(s). It can&apos;t be recovered.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <div className="grid gap-2">
                    <Label htmlFor="confirm-name">
                      Type <span className="font-semibold">{workspace.name}</span> to confirm
                    </Label>
                    <Input id="confirm-name" value={confirmName} onChange={(e) => setConfirmName(e.target.value)} autoComplete="off" />
                  </div>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                    <Button variant="destructive" onClick={destroy} disabled={confirmName !== workspace.name || del.isPending}>
                      {del.isPending && <Spinner data-icon="inline-start" />}
                      Delete permanently
                    </Button>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            }
          />
        )}
      </CardContent>
    </Card>
  )
}
